import { makePen, makeShadow } from "./world/pen";
import { defaults } from "./game/spec";
import { loadArt } from "./world/surfaces";
import { Stage } from "./world/stage";
const c = document.createElement("canvas");
c.style.cssText = "position:fixed;inset:0;width:100%;height:100%";
document.body.append(c);
loadArt().then((a) => {
  const s = new Stage(c, a, { room: 0, time: 1, quality: 2, reduce: true });
  s.frame("desk");
  s.update(1);
  defaults.forEach((kit, i) => {
    const p = makePen(kit, 2),
      sh = makeShadow(a);
    p.position.set(i ? 1 : -1, 0.063, i ? -0.72 : 0.72);
    p.rotation.y = i ? 3.4 : 0.24;
    sh.position.copy(p.position);
    sh.position.y = 0;
    sh.rotation.y = p.rotation.y;
    s.live.add(p, sh);
  });
  s.render();
  c.id = "ready";
});
