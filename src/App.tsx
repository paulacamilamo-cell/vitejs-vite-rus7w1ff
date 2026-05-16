import { useEffect, useMemo, useState } from 'react';

type Tarea = {
  id: number;
  tarea: string;
  responsable: string;
  equipo: string;
  inicio: string;
  fin: string;
  estado: string;
  urgencia: string;
};

type TareaConLayout = Tarea & {
  inicioDate: Date;
  finDate: Date;
  left: number;
  width: number;
  lane: number;
};

const coloresPersona = [
  '#2563eb',
  '#16a34a',
  '#ea580c',
  '#7c3aed',
  '#dc2626',
  '#0d9488',
  '#ca8a04',
  '#db2777',
  '#0891b2',
  '#65a30d',
  '#9333ea',
  '#be123c',
];

const meses = ['May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const DIA_PX = 12;
const LANE_HEIGHT = 30;
const HEADER_HEIGHT = 44;
const BASE_DATE = new Date('2026-05-01');
const END_DATE = new Date('2026-12-31');

function limpiar(valor: string) {
  return valor?.trim() || '';
}

function parseFecha(fecha: string) {
  return new Date(`${fecha}T00:00:00`);
}

function diasDesdeBase(fecha: Date) {
  return Math.floor(
    (fecha.getTime() - BASE_DATE.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function hayOverlap(a: TareaConLayout, b: TareaConLayout) {
  return a.inicioDate <= b.finDate && a.finDate >= b.inicioDate;
}

function emojiUrgencia(urgencia: string) {
  const valor = urgencia.toLowerCase();

  if (valor.includes('critica') || valor.includes('crítica')) return '🔥';
  if (valor.includes('alta')) return '🔴';
  if (valor.includes('media')) return '🟡';
  if (valor.includes('baja')) return '🟢';

  return '⚪';
}

function getLanes(tareas: TareaConLayout[]) {
  const tareasOrdenadas = [...tareas].sort((a, b) => {
    return a.inicioDate.getTime() - b.inicioDate.getTime();
  });

  const lanes: TareaConLayout[][] = [];

  tareasOrdenadas.forEach((tarea) => {
    let laneDisponible = -1;

    for (let i = 0; i < lanes.length; i++) {
      const tieneConflicto = lanes[i].some((t) => hayOverlap(t, tarea));

      if (!tieneConflicto) {
        laneDisponible = i;
        break;
      }
    }

    if (laneDisponible === -1) {
      lanes.push([]);
      laneDisponible = lanes.length - 1;
    }

    lanes[laneDisponible].push({
      ...tarea,
      lane: laneDisponible,
    });
  });

  return lanes;
}

export default function App() {
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [filtroEquipo, setFiltroEquipo] = useState('');
  const [filtroPersona, setFiltroPersona] = useState('');
  const [tareaActiva, setTareaActiva] = useState<Tarea | null>(null);

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    const response = await fetch(
      'https://opensheet.elk.sh/1KlpPnjC5aiFM8urZrMvBl3pGKIG3Bb4cAMo7XSgCLus/Cronograma'
    );

    const data = await response.json();

    setTareas(
      data.map((item: any, index: number) => ({
        id: index + 1,
        tarea: limpiar(item.Tarea),
        responsable: limpiar(item.Responsable),
        equipo: limpiar(item['Area o equipo']),
        inicio: limpiar(item.Inicio),
        fin: limpiar(item.Fin),
        estado: limpiar(item.Estado),
        urgencia: limpiar(item.Urgencia),
      }))
    );
  };

  const equipos = useMemo(() => {
    return [...new Set(tareas.map((t) => t.equipo).filter(Boolean))].sort();
  }, [tareas]);

  const personas = useMemo(() => {
    return [
      ...new Set(tareas.map((t) => t.responsable).filter(Boolean)),
    ].sort();
  }, [tareas]);

  const colorPorResponsable = (nombre: string) => {
    const index = personas.indexOf(nombre);
    return coloresPersona[index % coloresPersona.length] || '#64748b';
  };

  const tareasFiltradas = useMemo(() => {
    return tareas.filter((t) => {
      return (
        (!filtroEquipo || t.equipo === filtroEquipo) &&
        (!filtroPersona || t.responsable === filtroPersona) &&
        t.inicio &&
        t.fin
      );
    });
  }, [tareas, filtroEquipo, filtroPersona]);

  const tareasConLayoutBase = useMemo<TareaConLayout[]>(() => {
    return tareasFiltradas
      .map((tarea) => {
        const inicioDate = parseFecha(tarea.inicio);
        const finDate = parseFecha(tarea.fin);

        const inicio = diasDesdeBase(inicioDate);
        const fin = diasDesdeBase(finDate);
        const duracion = Math.max(fin - inicio + 1, 1);

        return {
          ...tarea,
          inicioDate,
          finDate,
          left: inicio * DIA_PX,
          width: Math.max(duracion * DIA_PX, 58),
          lane: 0,
        };
      })
      .filter(
        (t) => !isNaN(t.inicioDate.getTime()) && !isNaN(t.finDate.getTime())
      );
  }, [tareasFiltradas]);

  const lanes = useMemo(() => {
    return getLanes(tareasConLayoutBase);
  }, [tareasConLayoutBase]);

  const actividadesConLayout = useMemo(() => {
    return lanes.flat();
  }, [lanes]);

  const anchoMapa = useMemo(() => {
    const dias = Math.floor(
      (END_DATE.getTime() - BASE_DATE.getTime()) / (1000 * 60 * 60 * 24)
    );

    return dias * DIA_PX;
  }, []);

  const altoMapa = Math.max(
    520,
    HEADER_HEIGHT + lanes.length * LANE_HEIGHT + 80
  );

  const mesLeft = (mesIndex: number) => {
    const fecha = new Date(2026, mesIndex + 4, 1);
    return diasDesdeBase(fecha) * DIA_PX;
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: 28,
        fontFamily: 'Inter, Arial, sans-serif',
        background: '#f1f5f9',
        color: '#111827',
      }}
    >
      <div
        style={{
          marginBottom: 24,
          padding: '18px 20px',
          background: 'white',
          border: '1px solid #cbd5e1',
          borderRadius: 12,
          boxShadow: '0 10px 24px rgba(15,23,42,0.08)',
          color: '#111827',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 34,
            fontWeight: 900,
            color: '#111827',
          }}
        >
          Actividades ECR 2026
        </h1>

        <p
          style={{
            margin: '6px 0 0',
            color: '#111827',
            fontSize: 15,
            fontWeight: 500,
          }}
        >
          Mapa visual con detección real de sobreposición por fechas.
        </p>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: 18,
          color: '#111827',
        }}
      >
        <select
          value={filtroEquipo}
          onChange={(e) => setFiltroEquipo(e.target.value)}
          style={selectStyle}
        >
          <option value="">Todas las áreas o equipos</option>
          {equipos.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>

        <select
          value={filtroPersona}
          onChange={(e) => setFiltroPersona(e.target.value)}
          style={selectStyle}
        >
          <option value="">Todos los responsables</option>
          {personas.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <button
          onClick={() => {
            setFiltroEquipo('');
            setFiltroPersona('');
            setTareaActiva(null);
          }}
          style={buttonStyle}
        >
          Limpiar filtros
        </button>

        <strong style={{ marginLeft: 'auto', color: '#111827' }}>
          {tareasFiltradas.length} actividades · {lanes.length} niveles
        </strong>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 18,
        }}
      >
        {personas.map((persona) => (
          <button
            key={persona}
            onClick={() =>
              setFiltroPersona(filtroPersona === persona ? '' : persona)
            }
            style={{
              border: '1px solid #cbd5e1',
              background: filtroPersona === persona ? '#e2e8f0' : 'white',
              borderRadius: 999,
              padding: '7px 11px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              color: '#111827',
              fontWeight: 700,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: colorPorResponsable(persona),
              }}
            />
            {persona}
          </button>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 18,
          color: '#111827',
          fontWeight: 700,
        }}
      >
        <span>🔥 Crítica</span>
        <span>🔴 Alta</span>
        <span>🟡 Media</span>
        <span>🟢 Baja</span>
        <span>⚪ Sin urgencia</span>
      </div>

      <div
        style={{
          background: 'white',
          border: '1px solid #cbd5e1',
          borderRadius: 10,
          overflow: 'hidden',
          boxShadow: '0 12px 30px rgba(15,23,42,0.08)',
        }}
      >
        <div
          style={{
            overflowX: 'auto',
            overflowY: 'auto',
            maxHeight: 700,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: anchoMapa,
              height: altoMapa,
              minWidth: 1200,
              background:
                'linear-gradient(90deg, rgba(148,163,184,0.22) 1px, transparent 1px)',
              backgroundSize: `${DIA_PX * 7}px 100%`,
            }}
          >
            <div
              style={{
                position: 'sticky',
                top: 0,
                zIndex: 4,
                height: HEADER_HEIGHT,
                background: '#e2e8f0',
                borderBottom: '1px solid #cbd5e1',
              }}
            >
              {meses.map((mes, index) => (
                <div
                  key={mes}
                  style={{
                    position: 'absolute',
                    left: mesLeft(index),
                    top: 0,
                    width: 31 * DIA_PX,
                    height: HEADER_HEIGHT,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    borderLeft: '1px solid #cbd5e1',
                    color: '#111827',
                  }}
                >
                  {mes}
                </div>
              ))}
            </div>

            {lanes.map((_, index) => (
              <div
                key={`lane-guide-${index}`}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: HEADER_HEIGHT + index * LANE_HEIGHT,
                  height: LANE_HEIGHT,
                  background:
                    index % 2 === 0
                      ? 'rgba(255,255,255,0.18)'
                      : 'rgba(241,245,249,0.22)',
                }}
              />
            ))}

            {meses.map((mes, index) => (
              <div
                key={`line-${mes}`}
                style={{
                  position: 'absolute',
                  left: mesLeft(index),
                  top: HEADER_HEIGHT,
                  bottom: 0,
                  borderLeft: '1px solid rgba(100,116,139,0.28)',
                  zIndex: 1,
                }}
              />
            ))}

            {actividadesConLayout.map((tarea) => {
              const color = colorPorResponsable(tarea.responsable);
              const urgencia = emojiUrgencia(tarea.urgencia);

              return (
                <button
                  key={tarea.id}
                  onClick={() => setTareaActiva(tarea)}
                  title={`${tarea.tarea} | ${tarea.responsable} | ${tarea.urgencia}`}
                  style={{
                    position: 'absolute',
                    left: tarea.left,
                    top: HEADER_HEIGHT + tarea.lane * LANE_HEIGHT + 6,
                    width: tarea.width,
                    minWidth: 58,
                    height: 28,
                    borderRadius: 999,
                    border: '2px solid rgba(15,23,42,0.2)',
                    background: color,
                    color: '#111827',
                    cursor: 'pointer',
                    boxShadow: '0 8px 18px rgba(15,23,42,0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '0 10px',
                    fontSize: 11,
                    fontWeight: 900,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    zIndex: 3,
                  }}
                >
                  <span>{urgencia}</span>
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      color: '#111827',
                    }}
                  >
                    {tarea.tarea}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tareaActiva && (
        <div
          style={{
            marginTop: 18,
            background: 'white',
            border: '1px solid #cbd5e1',
            borderLeft: `8px solid ${colorPorResponsable(
              tareaActiva.responsable
            )}`,
            borderRadius: 10,
            padding: 16,
            boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
            color: '#111827',
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: 20, color: '#111827' }}>
            {emojiUrgencia(tareaActiva.urgencia)} {tareaActiva.tarea}
          </h2>

          <div
            style={{
              display: 'flex',
              gap: 18,
              flexWrap: 'wrap',
              color: '#111827',
            }}
          >
            <span>
              <strong>Responsable:</strong> {tareaActiva.responsable}
            </span>
            <span>
              <strong>Área o equipo:</strong> {tareaActiva.equipo}
            </span>
            <span>
              <strong>Fechas:</strong> {tareaActiva.inicio} → {tareaActiva.fin}
            </span>
            <span>
              <strong>Estado:</strong> {tareaActiva.estado}
            </span>
            <span>
              <strong>Urgencia:</strong> {emojiUrgencia(tareaActiva.urgencia)}{' '}
              {tareaActiva.urgencia || 'Sin urgencia'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  height: 40,
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  padding: '0 12px',
  background: 'white',
  fontSize: 14,
  color: '#111827',
  fontWeight: 600,
};

const buttonStyle: React.CSSProperties = {
  height: 40,
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  padding: '0 14px',
  background: 'white',
  color: '#111827',
  fontWeight: 800,
  cursor: 'pointer',
};
