/**
 * Primary flight display, as on a ground-control station.
 * Static until the robot layer loads; then src/robots/RobotLayer.tsx drives it from the real drone state
 * (#pfd-horizon, #pfd-tape, #pfd-roll, #pfd-spd, #pfd-alt, #pfd-mode).
 */
const CX = 160;
const CY = 112;
const PX_PER_DEG = 3; // pitch ladder scale
const TAPE_PX_PER_DEG = 2.4;
const CARD = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];

const Pfd = () => (
  <svg viewBox="0 0 320 236" className="block w-full" role="img" aria-label="Flight display: attitude, heading, speed and altitude of the drone on this page">
    <defs>
      <clipPath id="pfd-clip">
        <rect x="56" y="24" width="208" height="176" />
      </clipPath>
      <clipPath id="pfd-tape-clip">
        <rect x="56" y="206" width="208" height="26" />
      </clipPath>
    </defs>

    {/* attitude: sky over ground, moves with roll and pitch */}
    <g clipPath="url(#pfd-clip)">
      <g id="pfd-horizon">
        <rect x="-200" y={CY - 400} width="720" height="400" fill="#232A2F" />
        <rect x="-200" y={CY} width="720" height="400" fill="#2A211B" />
        <line x1="-200" x2="520" y1={CY} y2={CY} stroke="#E9ECEA" strokeWidth="1.5" />
        {[-20, -10, 10, 20].map((d) => (
          <g key={d} stroke="#E9ECEA" strokeOpacity="0.7" strokeWidth="1">
            <line x1={CX - (Math.abs(d) === 10 ? 22 : 34)} x2={CX + (Math.abs(d) === 10 ? 22 : 34)} y1={CY - d * PX_PER_DEG} y2={CY - d * PX_PER_DEG} strokeDasharray={d < 0 ? '5 4' : undefined} />
            <text x={CX + 42} y={CY - d * PX_PER_DEG + 3.5} fill="#8E989C" stroke="none" fontSize="9" fontFamily="IBM Plex Mono, monospace">{Math.abs(d)}</text>
          </g>
        ))}
      </g>
    </g>

    {/* roll scale and pointer */}
    <g stroke="#8E989C" strokeWidth="1.2" fill="none">
      <path d={`M${CX - 62} ${CY - 56} A 84 84 0 0 1 ${CX + 62} ${CY - 56}`} strokeOpacity="0.6" />
      {[-45, -30, -20, -10, 0, 10, 20, 30, 45].map((a) => {
        const r = (a * Math.PI) / 180;
        const len = a % 30 === 0 ? 9 : 5;
        return <line key={a} x1={CX + 84 * Math.sin(r)} y1={CY - 84 * Math.cos(r)} x2={CX + (84 - len) * Math.sin(r)} y2={CY - (84 - len) * Math.cos(r)} />;
      })}
    </g>
    <path id="pfd-roll" d={`M${CX} ${CY - 74} l-5 9 h10 z`} fill="#FF6A13" />

    {/* fixed aircraft symbol */}
    <g stroke="#FF6A13" strokeWidth="3" fill="none" strokeLinecap="square">
      <path d={`M${CX - 46} ${CY} h24 l8 8`} />
      <path d={`M${CX + 46} ${CY} h-24 l-8 8`} />
    </g>
    <rect x={CX - 2.5} y={CY - 2.5} width="5" height="5" fill="#FF6A13" />

    {/* speed (left) and altitude (right) boxes */}
    <g fontFamily="IBM Plex Mono, monospace" fontSize="13">
      <rect x="4" y={CY - 13} width="48" height="26" fill="#14171A" stroke="#3A444A" />
      <text id="pfd-spd" x="46" y={CY + 4.5} fill="#E9ECEA" textAnchor="end">0</text>
      <text x="6" y={CY - 18} fill="#8E989C" fontSize="9">SPD px/s</text>
      <rect x="268" y={CY - 13} width="48" height="26" fill="#14171A" stroke="#3A444A" />
      <text id="pfd-alt" x="310" y={CY + 4.5} fill="#E9ECEA" textAnchor="end">0</text>
      <text x="314" y={CY - 18} fill="#8E989C" fontSize="9" textAnchor="end">ALT px</text>
      <text id="pfd-mode" x="58" y="16" fill="#FF6A13" fontSize="11" fontWeight="500">STANDBY</text>
    </g>

    {/* heading tape */}
    <rect x="56" y="206" width="208" height="26" fill="#14171A" stroke="#3A444A" />
    <g clipPath="url(#pfd-tape-clip)">
      <g id="pfd-tape" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#8E989C">
        {Array.from({ length: 72 * 2 + 1 }, (_, i) => {
          const deg = i * 5 - 360;
          const x = CX + deg * TAPE_PX_PER_DEG;
          const major = deg % 30 === 0;
          const label = CARD[(((deg % 360) + 360) % 360) / 30];
          return (
            <g key={i}>
              <line x1={x} x2={x} y1="206" y2={major ? 214 : 210} stroke="#8E989C" />
              {major && <text x={x} y="227" textAnchor="middle" fill={label.length === 1 && isNaN(+label) ? '#E9ECEA' : '#8E989C'}>{label}</text>}
            </g>
          );
        })}
      </g>
    </g>
    <path d={`M${CX} 206 l-5 -7 h10 z`} fill="#FF6A13" />
  </svg>
);
export const PFD = { CX, CY, PX_PER_DEG, TAPE_PX_PER_DEG };
export default Pfd;
