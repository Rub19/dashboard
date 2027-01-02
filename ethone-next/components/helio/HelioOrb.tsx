export default function HelioOrb({ state = "idle", size = 120 }: { state?: "idle" | "thinking" | "listening" | "speaking"; size?: number }) {
  return (
    <span className="helio-orb" data-state={state} style={{ width: size, height: size }} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}
