import R from "@dimforge/rapier3d-compat";
export const dt = 1 / 120,
  radius = 0.006,
  half = 0.0665,
  limit = 0.025;
export function create(arena = 0, kit = 0, arcade = false) {
  if (!arcade) {
    arena = kit = 0;
  }
  const used = [false, false];
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.numSolverIterations = 12;
  world.timestep = dt;
  world.integrationParameters.lengthUnit = 0.1;
  world.createCollider(
    R.ColliderDesc.cuboid(0.35, 0.0125, 0.25)
      .setTranslation(0, -0.0125, 0)
      .setFriction([0.28, 0.1, 0.54][arena]),
  );
  const pens = [0.095, -0.095].map((z) => {
    const b = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(0, 0.007, z)
        .setCcdEnabled(true)
        .setAngularDamping(4)
        .setLinearDamping(0.65),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(0.0725, radius, radius)
        .setMass([0.012, 0.01, 0.015][kit])
        .setFriction(0.28)
        .setRestitution(0.18),
      b,
    );
    return b;
  });
  let still = 0,
    time = 0,
    bank = 0;
  const out = [false, false];
  function status() {
    return still >= 42
      ? out.some(Boolean)
        ? out.every(Boolean)
          ? "Both out"
          : out[0]
            ? "Blue out"
            : "Red out"
        : "Ready"
      : time > 15
        ? "Reset required"
        : "Moving";
  }
  const impact = { count: 0, x: 0, z: 0 };
  let touching = false;
  function step() {
    if (status() !== "Moving") return;
    world.step();
    let hit = false;
    if (!out.some(Boolean))
      world.contactPair(pens[0].collider(0), pens[1].collider(0), (m) => {
        if (m.numSolverContacts() > 0) {
          hit = true;
          if (!touching) {
            let point = m.solverContactPoint(0);
            impact.x = point.x;
            impact.z = point.z;
            impact.count++;
            touching = true;
          }
        }
      });
    touching = hit;

    time += dt;
    pens.forEach((p, i) => {
      if (p.translation().y < -0.1) {
        out[i] = true;
        p.setEnabled(false);
      }
    });
    still = pens.every(
      (p, i) =>
        out[i] ||
        p.isSleeping() ||
        (p.translation().y > -0.007 &&
          Math.hypot(...Object.values(p.linvel())) < 0.015 &&
          Math.hypot(...Object.values(p.angvel())) < 0.2),
    )
      ? still + 1
      : 0;
  }
  function advance(seconds: number) {
    bank += Math.min(seconds, 0.1);
    while (bank >= dt - 1e-10) {
      step();
      bank -= dt;
    }
  }
  function fire(
    i: number,
    a: number,
    power: number,
    offset: number,
    ability = "",
  ) {
    if (
      status() !== "Ready" ||
      (ability !== "" &&
        (!arcade || used[i] || !["Boost", "Brake"].includes(ability))) ||
      !pens[i] ||
      ![a, power, offset].every(Number.isFinite) ||
      power < 5 ||
      power > 100 ||
      Math.abs(offset) > 1
    )
      return false;
    if (ability) used[i] = true;
    if (arcade)
      pens.forEach((body, k) =>
        body.setLinearDamping(k === i && ability === "Brake" ? 3 : 0.65),
      );
    let b = pens[i],
      q = b.rotation(),
      v = b.translation(),
      d = half * offset,
      j = ((power * limit) / 100) * (ability === "Boost" ? 1.25 : 1);
    b.applyImpulseAtPoint(
      { x: Math.sin(a) * j, y: 0, z: -Math.cos(a) * j },
      {
        x: v.x + d * (1 - 2 * (q.y * q.y + q.z * q.z)),
        y: v.y + 2 * d * (q.x * q.y + q.z * q.w),
        z: v.z + 2 * d * (q.x * q.z - q.w * q.y),
      },
      true,
    );
    still = time = 0;
    return true;
  }
  return { impact, arena, kit, used, world, pens, status, fire, advance, out };
}
export { R };
