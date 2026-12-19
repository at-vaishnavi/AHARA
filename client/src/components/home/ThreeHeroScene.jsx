import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import heroFeastImg from '../../assets/hero-feast.jpg';
import foodPackingImg from '../../assets/food-packing.jpg';

/**
 * Hero Visual:
 * Combines real appetising culinary photography in 2.5D scroll-linked layers
 * with a gentle cursor tilt on desktop.
 */
export function ThreeHeroScene({ scrollProgress }) {
  const prefersReduced = useReducedMotion();

  // Scroll-driven 2.5D layer separation
  const mainScale = useTransform(scrollProgress, [0, 1], [1, 1.06]);
  const mainY = useTransform(scrollProgress, [0, 1], [0, -20]);
  const packY = useTransform(scrollProgress, [0, 1], [0, -44]);
  const packX = useTransform(scrollProgress, [0, 1], [0, 10]);

  // Subtle 3D cursor tilt
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const smoothTiltX = useSpring(tiltX, { stiffness: 120, damping: 22 });
  const smoothTiltY = useSpring(tiltY, { stiffness: 120, damping: 22 });

  const handleMove = (e) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    tiltY.set(nx * 4);
    tiltX.set(-ny * 4);
  };

  return (
    <div
      className="hero-visual-25d"
      onPointerMove={handleMove}
      onPointerLeave={() => {
        tiltX.set(0);
        tiltY.set(0);
      }}
    >
      <motion.div
        className="hero-photo-frame"
        style={
          prefersReduced
            ? undefined
            : {
                scale: mainScale,
                y: mainY,
                rotateX: smoothTiltX,
                rotateY: smoothTiltY,
                transformPerspective: 1000,
              }
        }
      >
        <img
          src={heroFeastImg}
          alt="Freshly prepared untouched meals arranged on a warm table"
        />
      </motion.div>

      <motion.div
        className="hero-pack-inset"
        style={prefersReduced ? undefined : { y: packY, x: packX }}
      >
        <img
          src={foodPackingImg}
          alt="Untouched surplus food hygienically packed into sealed containers"
        />
        <span className="hero-pack-caption">Sealed for Safe Collection</span>
      </motion.div>
    </div>
  );
}
