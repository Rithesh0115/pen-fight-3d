import { loadArt } from "./world/surfaces";
import { Stage } from "./world/stage";
const c = document.createElement("canvas");
c.style.cssText = "position:fixed;inset:0;width:100%;height:100%";
document.body.append(c);
loadArt().then((a) => {
  const s = new Stage(c, a, { room: 0, time: 1, quality: 2, reduce: true });
  s.frame("desk");
  s.update(1);
  s.render();
  c.id = "ready";
});
