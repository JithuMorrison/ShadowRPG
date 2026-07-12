import { useEffect, useRef, useState } from 'react';
import { CHUNK_SIZE } from '../engine/WorldStore.js';
import './MapUI.css';

const TS = 32;

export default function MapUI({ game, playerState, onClose }) {
  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(0.15); // Scale down world coordinates to map view
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [loadedChunks, setLoadedChunks] = useState([]);
  const [stats, setStats] = useState({ chunkCount: 0, tileCount: 0, landCount: 0 });
  const [selectedChunk, setSelectedChunk] = useState(null);

  // Center pan on player initially
  useEffect(() => {
    if (playerState) {
      setPan({ x: -playerState.x * zoom, y: -playerState.y * zoom });
    }
  }, []);

  // Update chunks info and render loop
  useEffect(() => {
    if (!game || !game.world) return;

    const updateMapData = () => {
      const chunksMap = game.world._chunks;
      const chunksList = [];
      let totalTiles = game.world._tiles ? game.world._tiles.size : 0;
      const landKeys = Object.keys(game._landData || {});

      if (chunksMap) {
        for (const [key, chunk] of chunksMap.entries()) {
          const [cx, cy] = key.split(',').map(Number);
          chunksList.push({
            key,
            cx,
            cy,
            status: chunk.status,
            tileCount: chunk.tiles ? chunk.tiles.size : 0
          });
        }
      }

      setLoadedChunks(chunksList);
      setStats({
        chunkCount: chunksList.length,
        tileCount: totalTiles,
        landCount: landKeys.length
      });
    };

    updateMapData();
    const interval = setInterval(updateMapData, 1000);
    return () => clearInterval(interval);
  }, [game]);

  // Canvas drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !game || !game.world) return;
    const ctx = canvas.getContext('2d');

    let animId;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();

      // Center origin in canvas + pan offset
      ctx.translate(canvas.width / 2 + pan.x, canvas.height / 2 + pan.y);
      ctx.scale(zoom, zoom);

      // Draw background grid for chunks
      const chunkWorldPixels = CHUNK_SIZE * TS;
      
      // Draw all tiles in cache
      if (game.world._tiles) {
        for (const [key, cell] of game.world._tiles.entries()) {
          const [tx, ty] = key.split(',').map(Number);
          const wx = tx * TS;
          const wy = ty * TS;

          // Color by tile type
          if (cell.tile === 'water' || cell.tile?.startsWith('wt_')) {
            ctx.fillStyle = '#1e88e5';
          } else if (cell.tile?.startsWith('ft_1_') || cell.tile?.startsWith('grass')) {
            ctx.fillStyle = '#43a047';
          } else if (cell.tile?.startsWith('ft_2_')) {
            ctx.fillStyle = '#8d6e63';
          } else {
            ctx.fillStyle = '#66bb6a';
          }
          ctx.fillRect(wx, wy, TS, TS);

          // Draw prop indicator
          if (cell.prop) {
            ctx.fillStyle = '#ffb300';
            ctx.fillRect(wx + 6, wy + 6, TS - 12, TS - 12);
          }
        }
      }

      // Draw chunk boundaries & labels for loaded areas
      if (game.world._chunks) {
        ctx.lineWidth = 2 / zoom;
        for (const [key, chunk] of game.world._chunks.entries()) {
          const [cx, cy] = key.split(',').map(Number);
          const wx = cx * chunkWorldPixels;
          const wy = cy * chunkWorldPixels;

          // Highlight loaded vs loading
          if (chunk.status === 'loaded') {
            ctx.strokeStyle = '#4caf50';
            ctx.fillStyle = 'rgba(76, 175, 80, 0.08)';
          } else {
            ctx.strokeStyle = '#29b6f6';
            ctx.fillStyle = 'rgba(41, 182, 246, 0.05)';
          }

          ctx.strokeRect(wx, wy, chunkWorldPixels, chunkWorldPixels);
          ctx.fillRect(wx, wy, chunkWorldPixels, chunkWorldPixels);

          // Draw chunk coordinates inside box
          if (zoom > 0.08) {
            ctx.save();
            ctx.scale(1 / zoom, 1 / zoom);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText(`Chunk (${cx}, ${cy})`, wx * zoom + 8, wy * zoom + 20);
            ctx.font = '10px sans-serif';
            ctx.fillStyle = '#a0aec0';
            ctx.fillText(`${chunk.tiles?.size || 0} tiles [${chunk.status.toUpperCase()}]`, wx * zoom + 8, wy * zoom + 36);
            ctx.restore();
          }
        }
      }

      // Draw land ownership overlays
      if (game._landData) {
        for (const [key, owned] of Object.entries(game._landData)) {
          const [tx, ty] = key.split(',').map(Number);
          const wx = tx * TS;
          const wy = ty * TS;
          const isMe = owned.ownerId === playerState?.id;

          ctx.fillStyle = isMe ? 'rgba(0, 230, 118, 0.35)' : 'rgba(255, 82, 82, 0.35)';
          ctx.fillRect(wx, wy, TS, TS);
          ctx.strokeStyle = isMe ? '#00e676' : '#ff5252';
          ctx.lineWidth = 1 / zoom;
          ctx.strokeRect(wx, wy, TS, TS);
        }
      }

      // Draw remote players
      if (game.remotePlayers) {
        for (const [id, rp] of game.remotePlayers.entries()) {
          ctx.beginPath();
          ctx.arc(rp.x + TS / 2, rp.y + TS / 2, 14 / zoom, 0, Math.PI * 2);
          ctx.fillStyle = '#29b6f6';
          ctx.fill();
          ctx.lineWidth = 2 / zoom;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }

      // Draw player marker (You)
      if (playerState) {
        const px = playerState.x + TS / 2;
        const py = playerState.y + TS / 2;

        ctx.beginPath();
        ctx.arc(px, py, 16 / zoom, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd700';
        ctx.fill();
        ctx.lineWidth = 3 / zoom;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Label
        if (zoom > 0.05) {
          ctx.save();
          ctx.scale(1 / zoom, 1 / zoom);
          ctx.fillStyle = '#ffd700';
          ctx.font = 'bold 13px sans-serif';
          ctx.fillText('📍 You', px * zoom - 18, py * zoom - 24);
          ctx.restore();
        }
      }

      ctx.restore();
      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, [zoom, pan, game, playerState]);

  const handleMouseDown = (e) => {
    setDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => setDragging(false);

  const centerOnPlayer = () => {
    if (playerState) {
      setPan({ x: -playerState.x * zoom, y: -playerState.y * zoom });
    }
  };

  const focusChunk = (cx, cy) => {
    const wx = cx * CHUNK_SIZE * TS + (CHUNK_SIZE * TS) / 2;
    const wy = cy * CHUNK_SIZE * TS + (CHUNK_SIZE * TS) / 2;
    setPan({ x: -wx * zoom, y: -wy * zoom });
    setSelectedChunk(`${cx},${cy}`);
  };

  return (
    <div className="map-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="map-panel">
        <div className="map-header">
          <span>🗺️ World Map & Loaded Areas</span>
          <button className="map-close" onClick={onClose}>✕</button>
        </div>

        <div className="map-body">
          <div
            className="map-canvas-container"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={e => {
              const delta = e.deltaY > 0 ? 0.9 : 1.1;
              setZoom(z => Math.min(Math.max(z * delta, 0.02), 1));
            }}
          >
            <div className="map-controls-floating">
              <button className="map-btn" onClick={centerOnPlayer}>📍 Center on Me</button>
              <button className="map-btn" onClick={() => setZoom(z => Math.min(z * 1.3, 1))}>🔍 +</button>
              <button className="map-btn" onClick={() => setZoom(z => Math.max(z / 1.3, 0.02))}>🔍 -</button>
            </div>
            <canvas ref={canvasRef} width={700} height={600} className="map-canvas" />
          </div>

          <div className="map-sidebar">
            <div className="map-section">
              <div className="map-section-title">World Overview</div>
              <div className="map-stat-row">
                <span>Active Chunks Loaded</span>
                <span className="map-stat-val">{stats.chunkCount}</span>
              </div>
              <div className="map-stat-row">
                <span>Cached Tiles in Memory</span>
                <span className="map-stat-val">{stats.tileCount}</span>
              </div>
              <div className="map-stat-row">
                <span>Land Plots Claimed</span>
                <span className="map-stat-val">{stats.landCount}</span>
              </div>
            </div>

            <div className="map-section">
              <div className="map-section-title">Map Legend</div>
              <div className="map-legend">
                <div className="map-legend-item">
                  <div className="map-legend-box" style={{ background: '#43a047' }}></div>
                  <span>Grassland</span>
                </div>
                <div className="map-legend-item">
                  <div className="map-legend-box" style={{ background: '#1e88e5' }}></div>
                  <span>Water / River</span>
                </div>
                <div className="map-legend-item">
                  <div className="map-legend-box" style={{ background: '#8d6e63' }}></div>
                  <span>Dirt / Path</span>
                </div>
                <div className="map-legend-item">
                  <div className="map-legend-box" style={{ background: '#ffb300' }}></div>
                  <span>Structures</span>
                </div>
                <div className="map-legend-item">
                  <div className="map-legend-box" style={{ background: '#00e676', border: '1px solid #fff' }}></div>
                  <span>Your Land</span>
                </div>
                <div className="map-legend-item">
                  <div className="map-legend-box" style={{ background: '#ff5252', border: '1px solid #fff' }}></div>
                  <span>Other's Land</span>
                </div>
              </div>
            </div>

            <div className="map-section" style={{ flex: 1 }}>
              <div className="map-section-title">
                <span>Loaded Areas List</span>
                <span style={{ fontSize: '0.75rem', color: '#64b5f6' }}>Click to focus</span>
              </div>
              <div className="map-chunk-list">
                {loadedChunks.map(c => (
                  <div
                    key={c.key}
                    className={`map-chunk-card ${selectedChunk === c.key ? 'active' : ''}`}
                    onClick={() => focusChunk(c.cx, c.cy)}
                  >
                    <div className="map-chunk-info">
                      <div className="map-chunk-coord">Chunk ({c.cx}, {c.cy})</div>
                      <div className="map-chunk-meta">{c.tileCount} tiles rendered</div>
                    </div>
                    <div className={`map-chunk-badge ${c.status === 'loaded' ? 'loaded' : ''}`}>
                      {c.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
