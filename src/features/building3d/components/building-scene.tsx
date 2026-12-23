"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { sideCones } from "@/entities/catalogue/lib/views";
import type { BuildingModel, BuildingViews } from "@/shared/api/generated/model";
import { localProjection, type LngLat } from "@/shared/lib/geo";
import type { Insets, Lookout } from "@/shared/three/camera-pilot";
import { areasGeometry, coneGeometry, type Point } from "@/shared/three/geometry";
import { readModelPalette, type ModelPalette } from "@/shared/three/palette";

import { FlatBuilding } from "../lib/flat-building";
import { GlassBuilding } from "../lib/glass-building";
import { landmarkLabel } from "../lib/label";
import { Neighbours } from "../lib/neighbours";
import { SUN, fitShadows, installEnvironment, skyMesh } from "../lib/sky";
import type { Storeys } from "../lib/storeys";
import { CameraRig } from "./camera-rig";

const GROUND_RADIUS = 14_000;
/** A flat outline is looked at from above, with the streets around it. */
const FLAT = { elevation: 38, reach: 75 };

/** Frees what a scene part made by hand when it goes. */
function useDispose(item: { dispose(): void }) {
  useEffect(() => () => item.dispose(), [item]);
}

function Daylight({ palette, storeys }: { palette: ModelPalette; storeys: Storeys }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const sky = useMemo(() => skyMesh(palette, 18_000, 0), [palette]);
  const light = useRef<THREE.DirectionalLight>(null);
  const reach = THREE.MathUtils.clamp(Math.max(storeys.radius * 3, storeys.height * 1.15), 140, 900);

  useEffect(() => {
    const remove = installEnvironment(gl, scene, palette);
    invalidate();
    return remove;
  }, [gl, invalidate, palette, scene]);

  useEffect(() => {
    if (light.current) fitShadows(light.current, reach);
    invalidate();
  }, [invalidate, reach]);

  return (
    <>
      <primitive object={sky} />
      <fog attach="fog" args={[palette.haze, 1_200, 11_000]} />
      <directionalLight
        ref={light}
        position={SUN.clone().multiplyScalar(reach * 2.2)}
        color={palette.sun}
        intensity={2.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={reach / 900}
        shadow-radius={3}
      />
      <hemisphereLight args={[palette.sky, palette.ground, 0.85]} />
    </>
  );
}

/** Ground, parks and water. Drawn first and without depth, so nothing flickers. */
function Ground({ model, palette }: { model: BuildingModel; palette: ModelPalette }) {
  const water = useMemo(() => areasGeometry(model.water), [model.water]);
  const parks = useMemo(() => areasGeometry(model.parks), [model.parks]);
  useDispose(water);
  useDispose(parks);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow renderOrder={-5}>
        <circleGeometry args={[GROUND_RADIUS, 96]} />
        <meshStandardMaterial color={palette.ground} roughness={1} envMapIntensity={0.55} depthWrite={false} />
      </mesh>
      <mesh geometry={parks} receiveShadow renderOrder={-4}>
        <meshStandardMaterial color={palette.park} roughness={1} envMapIntensity={0.55} depthWrite={false} />
      </mesh>
      <mesh geometry={water} receiveShadow renderOrder={-3}>
        <meshStandardMaterial
          color={palette.water}
          roughness={0.22}
          metalness={0.1}
          envMapIntensity={0.9}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

function Surroundings({
  model,
  palette,
  storeys,
  cut,
}: {
  model: BuildingModel;
  palette: ModelPalette;
  storeys: Storeys;
  /** Cut low what stands in front of the building; off at a window. */
  cut: boolean;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const neighbours = useMemo(
    () => new Neighbours(model.surroundings, storeys, palette),
    [model.surroundings, palette, storeys],
  );
  useDispose(neighbours);
  useEffect(() => invalidate(), [cut, invalidate]);
  useFrame(({ camera }, delta) => {
    if (neighbours.approach(cut ? 1 : 0, Math.min(delta, 0.05), camera.position)) invalidate();
  });
  return <primitive object={neighbours.object} />;
}

function setCursor(event: ThreeEvent<PointerEvent>, cursor: string) {
  const canvas = event.nativeEvent.target;
  if (canvas instanceof HTMLElement) canvas.style.cursor = cursor;
}

function Building({
  storeys,
  palette,
  floor,
  lifted,
  onPickFloor,
}: {
  storeys: Storeys;
  palette: ModelPalette;
  floor: number;
  lifted: boolean;
  onPickFloor?: (floor: number) => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const building = useMemo(() => new GlassBuilding(storeys, palette), [palette, storeys]);
  useDispose(building);
  const lift = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) lift.current = lifted ? 1 : 0;
    building.update(floor, lift.current);
    invalidate();
  }, [building, floor, invalidate, lifted]);

  useFrame((_, delta) => {
    const goal = lifted ? 1 : 0;
    if (lift.current === goal) return;
    const next = THREE.MathUtils.damp(lift.current, goal, 5.5, Math.min(delta, 0.05));
    lift.current = Math.abs(goal - next) < 0.002 ? goal : next;
    building.update(floor, lift.current);
    invalidate();
  });

  function pick(event: ThreeEvent<MouseEvent>) {
    // A drag that ends on the building turns it; only a tap picks a floor.
    if (!onPickFloor || event.delta > 6) return;
    event.stopPropagation();
    const picked = building.floorOf(event.object, event.instanceId);
    if (picked) onPickFloor(picked);
  }

  return (
    <primitive
      object={building.object}
      onClick={pick}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => setCursor(event, onPickFloor ? "pointer" : "")}
      onPointerOut={(event: ThreeEvent<PointerEvent>) => setCursor(event, "")}
    />
  );
}

/** A building whose height is not recorded: its outline on the ground. */
function Outline({ name, storeys, palette }: { name: string; storeys: Storeys; palette: ModelPalette }) {
  const outline = useMemo(() => new FlatBuilding(name, storeys, palette), [name, palette, storeys]);
  useDispose(outline);
  return <primitive object={outline.object} />;
}

/** What each side looks at from the chosen floor, as fans of colour. */
function ViewCones({
  views,
  origin,
  floor,
  storey,
}: {
  views: BuildingViews;
  origin: LngLat;
  floor: number;
  storey: number;
}) {
  const made = useMemo(() => {
    const { toMetres } = localProjection(origin);
    const cones = sideCones(views, floor, storey).map((cone) => ({
      id: cone.id,
      height: cone.windowHeight,
      geometry: coneGeometry(cone.cone.map(toMetres) as Point[], new THREE.Color(cone.color), 0.6),
    }));
    return { cones, dispose: () => cones.forEach((cone) => cone.geometry.dispose()) };
  }, [floor, origin, storey, views]);
  useDispose(made);
  return made.cones.map((cone) => (
    <mesh key={cone.id} geometry={cone.geometry} position-y={cone.height} renderOrder={3}>
      <meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  ));
}

/** Names over the landmarks open from this window. */
function Landmarks({
  model,
  names,
  eye,
  palette,
}: {
  model: BuildingModel;
  names: string[];
  /** Height of the window above the ground. */
  eye: number;
  palette: ModelPalette;
}) {
  const made = useMemo(() => {
    const sprites = model.landmarks
      .filter((landmark) => names.includes(landmark.name))
      .map((landmark) => landmarkLabel(landmark, eye, palette));
    return { sprites, dispose: () => sprites.forEach((label) => label.dispose()) };
  }, [eye, model.landmarks, names, palette]);
  useDispose(made);
  return made.sprites.map((label) => <primitive key={label.name} object={label.sprite} />);
}

export interface BuildingSceneProps {
  label: string;
  name: string;
  model: BuildingModel;
  storeys: Storeys;
  views: BuildingViews | null;
  floor: number;
  lifted: boolean;
  showSurroundings: boolean;
  lookout: Lookout | null;
  /** Landmarks open from the window looked out of. */
  landmarkNames: string[];
  insets: Insets;
  resetKey: number;
  onPickFloor: (floor: number) => void;
  onHeading: (degrees: number) => void;
}

/** The 3D scene of one building. Everything it shows is also in the panel beside it. */
export function BuildingScene({
  label,
  name,
  model,
  storeys,
  views,
  floor,
  lifted,
  showSurroundings,
  lookout,
  landmarkNames,
  insets,
  resetKey,
  onPickFloor,
  onHeading,
}: BuildingSceneProps) {
  const palette = useMemo(() => readModelPalette(), []);
  const flat = storeys.floors === 0;
  return (
    <Canvas
      role="img"
      aria-label={label}
      frameloop="demand"
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: 32, near: 1, far: 30_000 }}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, powerPreference: "high-performance" }}
      className="touch-none"
    >
      <Daylight palette={palette} storeys={storeys} />
      <Ground model={model} palette={palette} />
      {showSurroundings || lookout ? (
        <Surroundings model={model} palette={palette} storeys={storeys} cut={!lookout} />
      ) : null}
      {flat ? (
        <Outline name={name} storeys={storeys} palette={palette} />
      ) : (
        <Building
          storeys={storeys}
          palette={palette}
          floor={floor}
          lifted={lifted && !lookout}
          onPickFloor={lookout ? undefined : onPickFloor}
        />
      )}
      {views && !lookout ? (
        <ViewCones views={views} origin={model.origin as LngLat} floor={floor} storey={storeys.metres} />
      ) : null}
      {lookout ? <Landmarks model={model} names={landmarkNames} eye={lookout.position[1]} palette={palette} /> : null}
      <CameraRig
        height={storeys.height}
        radius={flat ? Math.max(FLAT.reach, storeys.radius * 1.6) : storeys.radius}
        elevation={flat ? FLAT.elevation : undefined}
        insets={insets}
        lookout={lookout}
        resetKey={resetKey}
        onHeading={onHeading}
      />
    </Canvas>
  );
}
