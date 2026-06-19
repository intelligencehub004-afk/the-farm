import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import { Coins } from 'lucide-react';
import * as THREE from 'three';

// --------------------------------------------------------
// Game Configuration & Types
// --------------------------------------------------------

type CropType = 'wheat' | 'carrot';
type AnimalType = 'chicken' | 'cow';
type ToolId = 'harvest' | CropType | AnimalType;

interface PlotData {
  id: number;
  x: number;
  z: number;
  state: 'empty' | 'growing' | 'ready';
  cropType: CropType | null;
  plantedAt: number;
}

interface AnimalData {
  id: number;
  type: AnimalType;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  state: 'producing' | 'ready';
  producedAt: number;
}

const CROP_INFO: Record<CropType, { name: string; icon: string; time: number; cost: number; reward: number; shape: 'cylinder' | 'cone'; color: string }> = {
  wheat: { name: 'Wheat', icon: '🌾', color: '#ffd700', time: 5000, cost: 10, reward: 25, shape: 'cylinder' },
  carrot: { name: 'Carrot', icon: '🥕', color: '#ff8800', time: 10000, cost: 25, reward: 60, shape: 'cone' },
};

const ANIMAL_INFO: Record<AnimalType, { name: string; icon: string; time: number; cost: number; reward: number }> = {
  chicken: { name: 'Chicken', icon: '🐔', time: 8000, cost: 50, reward: 20 },
  cow: { name: 'Cow', icon: '🐮', time: 15000, cost: 150, reward: 80 },
};

const TOOLS: { id: ToolId; name: string; icon: string; cost: number }[] = [
  { id: 'harvest', name: 'Harvest', icon: '✂️', cost: 0 },
  { id: 'wheat', name: 'Wheat', icon: '🌾', cost: CROP_INFO.wheat.cost },
  { id: 'carrot', name: 'Carrot', icon: '🥕', cost: CROP_INFO.carrot.cost },
  { id: 'chicken', name: 'Chicken', icon: '🐔', cost: ANIMAL_INFO.chicken.cost },
  { id: 'cow', name: 'Cow', icon: '🐮', cost: ANIMAL_INFO.cow.cost },
];

const INITIAL_COINS = 100;
const GRID_SIZE = 8;
const SPACING = 2.5;

function createInitialPlots(): PlotData[] {
  const plots: PlotData[] = [];
  let id = 0;
  const offset = ((GRID_SIZE - 1) * SPACING) / 2;
  for (let i = 0; i < GRID_SIZE; i++) {
    for (let j = 0; j < GRID_SIZE; j++) {
      plots.push({
        id: id++,
        x: i * SPACING - offset,
        z: j * SPACING - offset,
        state: 'empty',
        cropType: null,
        plantedAt: 0,
      });
    }
  }
  return plots;
}

// --------------------------------------------------------
// 3D Components
// --------------------------------------------------------

function FarmHouse() {
  return (
    <group position={[-14, 0, -14]} castShadow receiveShadow>
      {/* Base */}
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[4, 3, 4]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[3.5, 2, 4]} />
        <meshStandardMaterial color="#b91c1c" />
      </mesh>
      {/* Door */}
      <mesh position={[0, 1, 2.01]} castShadow>
        <boxGeometry args={[1, 2, 0.1]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      {/* Windows */}
      <mesh position={[-1, 1.5, 2.01]}>
        <boxGeometry args={[0.8, 0.8, 0.1]} />
        <meshStandardMaterial color="#bae6fd" />
      </mesh>
      <mesh position={[1, 1.5, 2.01]}>
        <boxGeometry args={[0.8, 0.8, 0.1]} />
        <meshStandardMaterial color="#bae6fd" />
      </mesh>
    </group>
  );
}

function Stable() {
  return (
    <group position={[14, 0, -14]} castShadow receiveShadow rotation={[0, -Math.PI / 4, 0]}>
      {/* Base/Walls */}
      <mesh position={[0, 1.5, -1]} castShadow receiveShadow>
        <boxGeometry args={[6, 3, 2]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 3.2, 0]} rotation={[-Math.PI / 12, 0, 0]} castShadow>
        <boxGeometry args={[6.5, 0.2, 5]} />
        <meshStandardMaterial color="#451a03" />
      </mesh>
      {/* Pillars */}
      <mesh position={[-2.5, 1.5, 1.5]} castShadow>
        <boxGeometry args={[0.4, 3, 0.4]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[2.5, 1.5, 1.5]} castShadow>
        <boxGeometry args={[0.4, 3, 0.4]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      {/* Fence in front */}
      <mesh position={[0, 0.5, 1.5]} castShadow>
        <boxGeometry args={[6, 1, 0.2]} />
        <meshStandardMaterial color="#d97706" />
      </mesh>
    </group>
  );
}

function Coop() {
  return (
    <group position={[-14, 0, 14]} castShadow receiveShadow rotation={[0, Math.PI / 2, 0]}>
      {/* Base */}
      <mesh position={[0, 0.8, 0]} castShadow>
        <boxGeometry args={[2, 1.6, 2]} />
        <meshStandardMaterial color="#b91c1c" />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 2, 0]} castShadow>
        <coneGeometry args={[1.6, 1, 4]} />
        <meshStandardMaterial color="#451a03" />
      </mesh>
      {/* Ramp */}
      <mesh position={[0, 0.4, 1.3]} rotation={[Math.PI / 4, 0, 0]} castShadow>
        <boxGeometry args={[0.6, 1.5, 0.1]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
    </group>
  );
}

function Crop({ type, plantedAt, state }: { type: CropType; plantedAt: number; state: string }) {
  const info = CROP_INFO[type];
  const meshRef = useRef<THREE.Mesh>(null);
  
  const isCyl = info.shape === 'cylinder';
  const maxScale = type === 'wheat' ? [0.4, 1.2, 0.4] as const : [0.5, 0.8, 0.5] as const;

  useFrame(() => {
    if (!meshRef.current) return;
    let progress = 1;
    if (state === 'growing') {
      progress = Math.min(1, (Date.now() - plantedAt) / info.time);
    }
    const scale = progress * 0.9 + 0.1; // scale from 0.1 to 1.0
    meshRef.current.scale.set(maxScale[0] * scale, maxScale[1] * scale, maxScale[2] * scale);
    meshRef.current.position.y = (maxScale[1] * scale) / 2 + 0.1;
  });

  return (
    <mesh ref={meshRef} castShadow>
      {isCyl ? <cylinderGeometry args={[1, 1, 1, 8]} /> : <coneGeometry args={[1, 1, 8]} />}
      <meshStandardMaterial color={info.color} />
    </mesh>
  );
}

function Plot({
  data,
  onClick,
}: {
  data: PlotData;
  onClick: (id: number) => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={[data.x, 0, data.z]}>
      {/* Soil Plot */}
      <mesh
        position={[0, 0.05, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onClick(data.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
        }}
      >
        <boxGeometry args={[2, 0.1, 2]} />
        <meshStandardMaterial color={hovered ? '#6b4d32' : '#5c4033'} roughness={1} />
      </mesh>

      {/* Frame / border of plot */}
      <mesh position={[0, 0.1, 0]}>
         <boxGeometry args={[2.2, 0.12, 2.2]} />
         <meshStandardMaterial color="#4a3020" />
      </mesh>

      {/* Crop */}
      {data.state !== 'empty' && data.cropType && (
        <Crop type={data.cropType} plantedAt={data.plantedAt} state={data.state} />
      )}

      {/* Ready indicator */}
      {data.state === 'ready' && (
        <mesh position={[0, 1.5, 0]}>
          <octahedronGeometry args={[0.15]} />
          <meshStandardMaterial color="#00ff00" emissive="#00cc00" />
        </mesh>
      )}
    </group>
  );
}

const ChickenMesh = () => (
  <group position={[0, 0.2, 0]}>
    <mesh castShadow><boxGeometry args={[0.3, 0.4, 0.4]} /><meshStandardMaterial color="white" /></mesh>
    <mesh position={[0, 0.25, 0.1]} castShadow><boxGeometry args={[0.05, 0.15, 0.1]} /><meshStandardMaterial color="red" /></mesh>
    <mesh position={[0, 0.1, 0.25]} castShadow><boxGeometry args={[0.1, 0.1, 0.1]} /><meshStandardMaterial color="orange" /></mesh>
  </group>
);

const CowMesh = () => (
  <group position={[0, 0.6, 0]}>
    <mesh castShadow><boxGeometry args={[0.8, 0.8, 1.4]} /><meshStandardMaterial color="white" /></mesh>
    <mesh position={[0.41, 0, 0]} castShadow><boxGeometry args={[0.02, 0.4, 0.4]} /><meshStandardMaterial color="#222" /></mesh>
    <mesh position={[-0.41, 0.2, -0.3]} castShadow><boxGeometry args={[0.02, 0.3, 0.3]} /><meshStandardMaterial color="#222" /></mesh>
    <mesh position={[0, 0.3, 0.8]} castShadow><boxGeometry args={[0.5, 0.5, 0.5]} /><meshStandardMaterial color="white" /></mesh>
    <mesh position={[0, 0.15, 1.06]} castShadow><boxGeometry args={[0.55, 0.2, 0.1]} /><meshStandardMaterial color="pink" /></mesh>
    {/* Legs */}
    <mesh position={[0.3, -0.4, 0.5]} castShadow><boxGeometry args={[0.15, 0.6, 0.15]} /><meshStandardMaterial color="#ccc" /></mesh>
    <mesh position={[-0.3, -0.4, 0.5]} castShadow><boxGeometry args={[0.15, 0.6, 0.15]} /><meshStandardMaterial color="#ccc" /></mesh>
    <mesh position={[0.3, -0.4, -0.5]} castShadow><boxGeometry args={[0.15, 0.6, 0.15]} /><meshStandardMaterial color="#ccc" /></mesh>
    <mesh position={[-0.3, -0.4, -0.5]} castShadow><boxGeometry args={[0.15, 0.6, 0.15]} /><meshStandardMaterial color="#ccc" /></mesh>
  </group>
);

function FarmAnimal({ data, onClick }: { data: AnimalData; onClick: (id: number) => void }) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  // Initialize position to avoid snapping from 0,0
  useLayoutEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.set(data.x, 0, data.z);
    }
  }, [data.x, data.z]);

  useFrame((stateObj, delta) => {
    if (!groupRef.current) return;
    
    const speed = 1.2;
    const curX = groupRef.current.position.x;
    const curZ = groupRef.current.position.z;
    const dx = data.targetX - curX;
    const dz = data.targetZ - curZ;
    const dist = Math.sqrt(dx*dx + dz*dz);
    
    let isMoving = false;
    if (dist > 0.05) {
      isMoving = true;
      const step = Math.min(speed * delta, dist);
      // Face movement direction
      const targetRot = Math.atan2(dx, dz);
      // Smooth rotation (simplified lerp)
      const currentRot = groupRef.current.rotation.y;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(currentRot, targetRot, 0.1);
      
      groupRef.current.position.x += (dx / dist) * step;
      groupRef.current.position.z += (dz / dist) * step;
    }

    if (bodyRef.current) {
      if (isMoving) {
        // Bobbing up and down when moving
        bodyRef.current.position.y = Math.sin(stateObj.clock.elapsedTime * 15) * 0.1;
      } else {
        bodyRef.current.position.y = 0;
      }
    }
  });

  return (
    <group 
      ref={groupRef} 
      onClick={(e) => { e.stopPropagation(); onClick(data.id); }}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
      onPointerOut={(e) => { e.stopPropagation(); setHovered(false); }}
    >
      <group ref={bodyRef}>
        {data.type === 'chicken' ? <ChickenMesh /> : <CowMesh />}
        {hovered && (
          // Hover highlighting ring
          <mesh position={[0, 0.1, 0]} rotation={[-Math.PI/2, 0, 0]}>
            <ringGeometry args={[0.5, 0.7, 16]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.5} />
          </mesh>
        )}
      </group>
      
      {/* Ready indicator */}
      {data.state === 'ready' && (
        <mesh position={[0, data.type === 'cow' ? 2.5 : 1.5, 0]}>
          <octahedronGeometry args={[0.2]} />
          <meshStandardMaterial color="#ffea00" emissive="#ccaa00" />
        </mesh>
      )}
    </group>
  );
}

function FarmerCharacter({ targetPos, joystickInput, playerPosRef }: { targetPos: { x: number, z: number }, joystickInput: React.MutableRefObject<{x: number, z: number}>, playerPosRef: React.MutableRefObject<THREE.Vector3> }) {
  const groupRef = useRef<THREE.Group>(null);
  const localTarget = useRef({ x: targetPos.x, z: targetPos.z });

  useEffect(() => {
    localTarget.current = { x: targetPos.x, z: targetPos.z };
  }, [targetPos]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    
    const joystick = joystickInput.current;
    // When joystick is being pushed (with some deadzone)
    const isJoyStickActive = Math.abs(joystick.x) > 0.05 || Math.abs(joystick.z) > 0.05;
    
    const speed = 6;
    const cur = groupRef.current.position;
    
    let isMoving = false;
    let targetRot = groupRef.current.rotation.y;

    if (isJoyStickActive) {
      cur.x += joystick.x * speed * delta;
      cur.z += joystick.z * speed * delta;
      targetRot = Math.atan2(joystick.x, joystick.z);
      isMoving = true;
      
      // Update local target so it doesn't snap back when released
      localTarget.current.x = cur.x;
      localTarget.current.z = cur.z;
    } else {
      const targetVector = new THREE.Vector3(localTarget.current.x, 0, localTarget.current.z);
      const dist = cur.distanceTo(targetVector);
      if (dist > 0.1) {
        const dir = targetVector.clone().sub(cur).normalize();
        cur.add(dir.multiplyScalar(speed * delta));
        targetRot = Math.atan2(dir.x, dir.z);
        isMoving = true;
      }
    }

    if (isMoving) {
      // Angle lerp for smooth rotation
      let diff = targetRot - groupRef.current.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // Normalize
      groupRef.current.rotation.y += diff * 0.15;
      
      // Bobbing effect
      groupRef.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 15)) * 0.2;
    } else {
      groupRef.current.position.y = 0;
    }

    playerPosRef.current.copy(cur);
  });

  return (
    <group ref={groupRef}>
      <group position={[0, 0.3, 0]}>
        {/* Body */}
        <mesh position={[0, 0.6, 0]} castShadow><boxGeometry args={[0.5, 0.6, 0.3]} /><meshStandardMaterial color="#4ade80" /></mesh>
        {/* Overall straps */}
        <mesh position={[-0.15, 0.6, 0.16]} castShadow><boxGeometry args={[0.1, 0.6, 0.05]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        <mesh position={[0.15, 0.6, 0.16]} castShadow><boxGeometry args={[0.1, 0.6, 0.05]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        {/* Head */}
        <mesh position={[0, 1.1, 0]} castShadow><boxGeometry args={[0.4, 0.4, 0.4]} /><meshStandardMaterial color="#fca5a5" /></mesh>
        {/* Hat */}
        <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.4, 0.4, 0.05, 12]} /><meshStandardMaterial color="#fcd34d" /></mesh>
        <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.2, 12]} /><meshStandardMaterial color="#fcd34d" /></mesh>
        {/* Legs */}
        <mesh position={[-0.15, 0.15, 0]} castShadow><boxGeometry args={[0.15, 0.3, 0.15]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        <mesh position={[0.15, 0.15, 0]} castShadow><boxGeometry args={[0.15, 0.3, 0.15]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        {/* Arms */}
        <mesh position={[-0.35, 0.6, 0]} castShadow><boxGeometry args={[0.15, 0.5, 0.15]} /><meshStandardMaterial color="#fca5a5" /></mesh>
        <mesh position={[0.35, 0.6, 0]} castShadow><boxGeometry args={[0.15, 0.5, 0.15]} /><meshStandardMaterial color="#fca5a5" /></mesh>
      </group>
    </group>
  );
}

function CameraFollow({ playerPosRef }: { playerPosRef: React.MutableRefObject<THREE.Vector3> }) {
  const controlsRef = useRef<any>(null);
  
  useFrame(() => {
    if (controlsRef.current) {
      const target = playerPosRef.current.clone().add(new THREE.Vector3(0, 1.5, 0));
      controlsRef.current.target.lerp(target, 0.1);
    }
  });

  return (
    <OrbitControls 
      ref={controlsRef} 
      makeDefault 
      minDistance={3} 
      maxDistance={30} 
      maxPolarAngle={Math.PI / 2 - 0.05} 
    />
  );
}

function TargetMarker({ targetPos }: { targetPos: { x: number, z: number } }) {
  const markerRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (markerRef.current) {
      markerRef.current.rotation.z = -state.clock.elapsedTime * 2;
      const scale = 1 + Math.sin(state.clock.elapsedTime * 8) * 0.1;
      markerRef.current.scale.set(scale, scale, 1);
    }
  });
  return (
    <mesh ref={markerRef} position={[targetPos.x, 0.05, targetPos.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.3, 0.4, 16]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
    </mesh>
  );
}

function FarmScene({
  plots,
  animals,
  playerTarget,
  joystickInput,
  playerPosRef,
  onPlotClick,
  onGroundClick,
  onAnimalClick,
}: {
  plots: PlotData[];
  animals: AnimalData[];
  playerTarget: { x: number, z: number };
  joystickInput: React.MutableRefObject<{x: number, z: number}>;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  onPlotClick: (id: number) => void;
  onGroundClick: (x: number, z: number) => void;
  onAnimalClick: (id: number) => void;
}) {
  return (
    <>
      <CameraFollow playerPosRef={playerPosRef} />
      <FarmerCharacter targetPos={playerTarget} joystickInput={joystickInput} playerPosRef={playerPosRef} />
      <TargetMarker targetPos={playerTarget} />
      <Sky distance={450000} sunPosition={[0, 1, 0]} inclination={0} azimuth={0.25} />
      <ambientLight intensity={0.5} />
      <directionalLight
        castShadow
        position={[10, 20, 10]}
        intensity={1.5}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
      />

      {/* Grass Ground */}
      <mesh 
        rotation={[-Math.PI / 2, 0, 0]} 
        position={[0, 0, 0]} 
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onGroundClick(e.point.x, e.point.z);
        }}
      >
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#4CAF50" />
      </mesh>

      {/* Buildings */}
      <FarmHouse />
      <Stable />
      <Coop />

      {/* Plots */}
      {plots.map((plot) => (
        <Plot key={plot.id} data={plot} onClick={onPlotClick} />
      ))}

      {/* Animals */}
      {animals.map((animal) => (
        <FarmAnimal key={animal.id} data={animal} onClick={onAnimalClick} />
      ))}
    </>
  );
}

// --------------------------------------------------------
// Main App Component
// --------------------------------------------------------

function Joystick({ onMove }: { onMove: (pos: { x: number, z: number }) => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });

  const updatePos = (clientX: number, clientY: number) => {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxDist = rect.width / 2;
    
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    
    setStickPos({ x: dx, y: dy });
    onMove({ x: dx / maxDist, z: dy / maxDist }); // normalized -1 to 1
  };

  return (
    <div
      ref={baseRef}
      className={`w-28 h-28 rounded-full bg-white/20 border-2 border-white/40 backdrop-blur-md flex items-center justify-center touch-none transition-opacity ${isDragging ? 'opacity-100' : 'opacity-70'}`}
      onPointerDown={(e) => {
        e.stopPropagation();
        setIsDragging(true);
        updatePos(e.clientX, e.clientY);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (isDragging) {
          updatePos(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        setIsDragging(false);
        setStickPos({ x: 0, y: 0 });
        onMove({ x: 0, z: 0 });
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={(e) => {
        setIsDragging(false);
        setStickPos({ x: 0, y: 0 });
        onMove({ x: 0, z: 0 });
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
    >
      <div 
        className="w-12 h-12 rounded-full bg-white/90 shadow-xl border border-gray-200"
        style={{ transform: `translate(${stickPos.x}px, ${stickPos.y}px)` }}
      />
    </div>
  );
}

export default function App() {
  const [coins, setCoins] = useState(INITIAL_COINS);
  const [plots, setPlots] = useState<PlotData[]>(createInitialPlots);
  const [animals, setAnimals] = useState<AnimalData[]>([]);
  const [selectedTool, setSelectedTool] = useState<ToolId>('wheat');
  const [playerTarget, setPlayerTarget] = useState({ x: 0, z: 0 });
  const joystickInput = useRef({ x: 0, z: 0 });
  const playerPosRef = useRef(new THREE.Vector3(0, 0, 0));

  // Game Logic Loop (Growth and Animal AI updates)
  useEffect(() => {
    const intervalId = setInterval(() => {
      const now = Date.now();

      // Update Plots
      setPlots((prev) => {
        let changed = false;
        const next = prev.map((p) => {
          if (p.state === 'growing' && p.cropType) {
            if (now - p.plantedAt >= CROP_INFO[p.cropType].time) {
              changed = true;
              return { ...p, state: 'ready' as const };
            }
          }
          return p;
        });
        return changed ? next : prev;
      });

      // Update Animals
      setAnimals((prev) => {
        let changed = false;
        const next = prev.map((a) => {
          let updated = { ...a };
          
          // Resource Production processing
          if (updated.state === 'producing' && now - updated.producedAt >= ANIMAL_INFO[updated.type].time) {
            updated.state = 'ready';
            changed = true;
          }
          
          // Random Wandering Logic
          if (Math.random() < 0.2) { // 20% chance every 500ms to pick new target
            // Keep animals roughly within a sensible field area
            updated.targetX = Math.max(-15, Math.min(15, updated.targetX + (Math.random() - 0.5) * 8));
            updated.targetZ = Math.max(-15, Math.min(15, updated.targetZ + (Math.random() - 0.5) * 8));
            changed = true;
          }
          return updated;
        });
        return changed ? next : prev;
      });

    }, 500); // Check every half a second

    return () => clearInterval(intervalId);
  }, []);

  const handlePlotClick = (id: number) => {
    const plot = plots.find(p => p.id === id);
    if (plot) setPlayerTarget({ x: plot.x, z: plot.z });

    setPlots((prev) => {
      return prev.map((plot) => {
        if (plot.id !== id) return plot;

        if (selectedTool === 'harvest') {
          if (plot.state === 'ready' && plot.cropType) {
            // Harvest Crop
            setCoins((c) => c + CROP_INFO[plot.cropType!].reward);
            return { ...plot, state: 'empty', cropType: null, plantedAt: 0 };
          }
        } else if (selectedTool === 'wheat' || selectedTool === 'carrot') {
          // Plant Crop
          if (plot.state === 'empty') {
            const cropInfo = CROP_INFO[selectedTool];
            if (coins >= cropInfo.cost) {
              setCoins((c) => c - cropInfo.cost);
              return { ...plot, state: 'growing', cropType: selectedTool, plantedAt: Date.now() };
            }
          }
        }
        return plot;
      });
    });
  };

  const handleGroundClick = (x: number, z: number) => {
    setPlayerTarget({ x, z });
    // Only handle placing Animals on grass
    if (selectedTool === 'chicken' || selectedTool === 'cow') {
      const info = ANIMAL_INFO[selectedTool];
      if (coins >= info.cost) {
        setCoins((c) => c - info.cost);
        setAnimals((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            type: selectedTool,
            x,
            z,
            targetX: x,
            targetZ: z,
            state: 'producing',
            producedAt: Date.now(),
          },
        ]);
      }
    }
  };

  const handleAnimalClick = (id: number) => {
    const animal = animals.find(a => a.id === id);
    if (animal) setPlayerTarget({ x: animal.x, z: animal.z });

    if (selectedTool === 'harvest') {
      setAnimals((prev) =>
        prev.map((a) => {
          if (a.id === id && a.state === 'ready') {
            // Harvest Animal Product
            setCoins((c) => c + ANIMAL_INFO[a.type].reward);
            return { ...a, state: 'producing', producedAt: Date.now() };
          }
          return a;
        })
      );
    }
  };

  const currentToolInfo = TOOLS.find(t => t.id === selectedTool);

  return (
    <div className="w-full h-screen relative bg-blue-200 overflow-hidden select-none touch-none">
      <Canvas shadows camera={{ position: [0, 10, 10], fov: 50 }}>
        <FarmScene 
          plots={plots} 
          animals={animals}
          playerTarget={playerTarget}
          joystickInput={joystickInput}
          playerPosRef={playerPosRef}
          onPlotClick={handlePlotClick} 
          onGroundClick={handleGroundClick}
          onAnimalClick={handleAnimalClick}
        />
      </Canvas>

      {/* Joystick UI */}
      <div className="absolute bottom-32 left-4 md:bottom-8 md:left-8 pointer-events-auto z-50">
        <Joystick onMove={(pos) => { joystickInput.current = pos; }} />
      </div>

      {/* Top UI Overlay */}
      <div className="absolute top-0 left-0 w-full p-3 md:p-4 pointer-events-none flex justify-between items-start">
        <div className="bg-white/90 backdrop-blur shadow-lg rounded-xl p-2 md:p-3 flex items-center space-x-1.5 md:space-x-2 pointer-events-auto border-2 border-yellow-400">
          <Coins className="text-yellow-500 w-5 h-5 md:w-6 md:h-6" />
          <span className="text-xl md:text-2xl font-bold text-gray-800 tracking-tight">{coins}</span>
        </div>

        <div className="bg-white/80 backdrop-blur px-3 py-1.5 md:px-4 md:py-2 rounded-xl shadow-md font-bold text-gray-700 pointer-events-auto border border-gray-100 text-sm md:text-base">
          The Farm 3D
        </div>
      </div>

      {/* Bottom UI Toolbar */}
      <div className="absolute bottom-4 left-0 w-full pointer-events-none flex flex-col items-center px-2">
        
        {/* Helper Hint */}
        <div className="bg-slate-800/80 text-white px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs md:text-sm font-medium mb-2 md:mb-4 shadow-lg backdrop-blur pointer-events-auto transition-opacity opacity-90 transition-all duration-300 text-center max-w-full truncate">
           {selectedTool === 'harvest' && '✂️ Click grown crops & ready animals to collect.'}
           {(selectedTool === 'wheat' || selectedTool === 'carrot') && `🌱 Click empty dirt plots to plant ${currentToolInfo?.name}.`}
           {(selectedTool === 'chicken' || selectedTool === 'cow') && `🌿 Click anywhere on the grass to place a ${currentToolInfo?.name}.`}
        </div>

        <div className="bg-white/95 backdrop-blur shadow-2xl rounded-2xl p-1 md:p-2 flex space-x-1 md:space-x-2 pointer-events-auto border border-gray-100 max-w-full overflow-x-auto w-auto" style={{ scrollbarWidth: 'none' }}>
          {TOOLS.map((tool) => {
            const isSelected = selectedTool === tool.id;
            const canAfford = tool.cost === 0 || coins >= tool.cost;

            return (
              <button
                key={tool.id}
                onClick={() => setSelectedTool(tool.id)}
                className={`flex-shrink-0 p-2 md:p-3 rounded-xl flex flex-col items-center justify-center min-w-[64px] md:min-w-[80px] transition-all relative ${
                  isSelected
                    ? 'bg-blue-50 ring-2 ring-blue-500 transform -translate-y-1'
                    : 'hover:bg-gray-50'
                } ${!canAfford && !isSelected ? 'opacity-40 grayscale pointer-events-none' : ''}`}
              >
                <div className="text-xl md:text-2xl mb-1">{tool.icon}</div>
                <span className={`text-[10px] md:text-xs font-bold leading-none ${isSelected ? 'text-blue-800' : 'text-gray-700'}`}>
                  {tool.name}
                </span>
                {tool.cost > 0 && (
                  <div className="flex items-center space-x-1 mt-1.5 bg-gray-100 px-1.5 md:px-2 py-0.5 rounded-full">
                    <Coins className="w-2.5 h-2.5 md:w-3 md:h-3 text-yellow-500" />
                    <span className="text-[9px] md:text-[10px] font-bold text-gray-600">{tool.cost}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
      
    </div>
  );
}
