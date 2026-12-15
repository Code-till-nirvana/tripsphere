/* eslint-disable react/prop-types, react/no-unknown-property */
import { Component, useEffect, useMemo } from 'react';
import * as THREE from 'three';

export class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

/**
 * Reusable React Three Fiber 3D Commercial Passenger Jet.
 * Local coordinate convention:
 *   +Z = aircraft nose forward direction
 *   +Y = dorsal up (vertical tail stabilizer points +Y)
 *   +X = starboard wing
 */
export default function AircraftMesh({
  scale = 1,
  accentColor = '#2dd4bf',
  bodyColor = '#f4f7f6',
  bellyColor = '#0f2924',
  lightweight = false,
}) {
  const seg = lightweight ? 10 : 18;
  const wingGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0.05, 0.24);
    shape.lineTo(1.22, -0.34);
    shape.lineTo(1.16, -0.49);
    shape.lineTo(0.05, -0.2);
    shape.lineTo(-1.16, -0.49);
    shape.lineTo(-1.22, -0.34);
    shape.lineTo(-0.05, 0.24);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.035,
      bevelEnabled: !lightweight,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: lightweight ? 0 : 2,
    });
    // Shape is XY; rotate +90deg around X so +Y maps to +Z (root forward)
    // and negative-Y wingtips sweep backward toward -Z to meet winglets at z=-0.4.
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0.035, 0);
    return geo;
  }, [lightweight]);

  const tailPlaneGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0.03, 0.08);
    shape.lineTo(0.46, -0.14);
    shape.lineTo(0.42, -0.24);
    shape.lineTo(0.03, -0.1);
    shape.lineTo(-0.42, -0.24);
    shape.lineTo(-0.46, -0.14);
    shape.lineTo(-0.03, 0.08);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.024,
      bevelEnabled: !lightweight,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      bevelSegments: lightweight ? 0 : 1,
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0.024, 0);
    return geo;
  }, [lightweight]);

  const finGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-0.24, 0);
    shape.lineTo(-0.42, 0.42);
    shape.lineTo(-0.24, 0.42);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.026,
      bevelEnabled: !lightweight,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: lightweight ? 0 : 1,
    });
    // Rotate so triangle lies in YZ plane: local X maps along Z (+back = -Z), Y stays +Y
    geo.rotateY(-Math.PI / 2);
    geo.translate(0.013, 0.04, 0);
    return geo;
  }, [lightweight]);

  useEffect(() => {
    return () => {
      wingGeo.dispose();
      tailPlaneGeo.dispose();
      finGeo.dispose();
    };
  }, [wingGeo, tailPlaneGeo, finGeo]);

  return (
    <group scale={scale}>
      {/* Main cylindrical fuselage along Z */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!lightweight}>
        <cylinderGeometry args={[0.11, 0.095, 1.38, seg]} />
        <meshStandardMaterial color={bodyColor} metalness={0.35} roughness={0.28} />
      </mesh>

      {/* Nose cone (+Z apex) */}
      <mesh position={[0, -0.004, 0.85]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.11, 0.34, seg]} />
        <meshStandardMaterial color={bodyColor} metalness={0.38} roughness={0.25} />
      </mesh>

      {/* Cockpit visor band near +Z */}
      <mesh position={[0, 0.055, 0.72]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.11, 0.045, 0.12]} />
        <meshStandardMaterial
          color="#0a1f1b"
          emissive={accentColor}
          emissiveIntensity={0.4}
          metalness={0.8}
          roughness={0.15}
        />
      </mesh>

      {/* Tail cone (-Z apex) */}
      <mesh position={[0, 0.01, -0.83]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.095, 0.3, seg]} />
        <meshStandardMaterial color={bellyColor} metalness={0.4} roughness={0.3} />
      </mesh>

      {/* Emerald livery stripe along fuselage */}
      <mesh position={[0, -0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.113, 0.098, 1.24, seg]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={0.25}
          metalness={0.45}
          roughness={0.35}
        />
      </mesh>

      {/* Swept main wings */}
      <mesh geometry={wingGeo} position={[0, -0.02, 0.1]} castShadow={!lightweight}>
        <meshStandardMaterial color="#e5efec" metalness={0.42} roughness={0.28} />
      </mesh>

      {/* Winglet tips */}
      <mesh position={[1.19, 0.04, -0.4]} rotation={[0, 0, -0.3]}>
        <boxGeometry args={[0.02, 0.14, 0.14]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.45} />
      </mesh>
      <mesh position={[-1.19, 0.04, -0.4]} rotation={[0, 0, 0.3]}>
        <boxGeometry args={[0.02, 0.14, 0.14]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.45} />
      </mesh>

      {/* Twin under-wing jet nacelles */}
      <mesh position={[0.45, -0.08, -0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.048, 0.04, 0.28, 12]} />
        <meshStandardMaterial color="#1d3530" metalness={0.65} roughness={0.25} />
      </mesh>
      <mesh position={[-0.45, -0.08, -0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.048, 0.04, 0.28, 12]} />
        <meshStandardMaterial color="#1d3530" metalness={0.65} roughness={0.25} />
      </mesh>

      {/* Glowing engine intakes & exhaust rings */}
      <mesh position={[0.45, -0.08, -0.21]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.032, 0.015, 0.05, 10]} />
        <meshBasicMaterial color={accentColor} />
      </mesh>
      <mesh position={[-0.45, -0.08, -0.21]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.032, 0.015, 0.05, 10]} />
        <meshBasicMaterial color={accentColor} />
      </mesh>

      {/* Vertical tail fin */}
      <mesh geometry={finGeo} position={[0, 0.04, -0.62]}>
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={0.35}
          metalness={0.35}
          roughness={0.3}
        />
      </mesh>

      {/* Horizontal tail stabilizers */}
      <mesh geometry={tailPlaneGeo} position={[0, 0.03, -0.7]}>
        <meshStandardMaterial color="#dde8e5" metalness={0.4} roughness={0.3} />
      </mesh>
    </group>
  );
}
