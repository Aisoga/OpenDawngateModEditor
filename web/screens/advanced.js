// The mod as the file has it, only to read and to copy.
import { h, put, toast } from "../ui.js";
import { mod, whole } from "../store.js";

export const screen = {
  id: "advanced", nav: "Advanced", low: true,
  draw(scope) {
    const pre = h("pre.json", { tabIndex: 0, "aria-label": "The mod's file" });
    scope.watch(() => put(pre, JSON.stringify(whole(mod.doc), null, 2)));
    const copy = async () => { try { await navigator.clipboard.writeText(pre.textContent); toast("The text is copied."); } catch { getSelection().selectAllChildren(pre); toast("Press Ctrl+C to copy it."); } };
    return [h("div.head", null, h("h1", null, "Advanced"), h("span.gap"), h("button.btn.small", { onclick: copy }, "Copy")), h("p.lead", null, "This is what your mod's file says. It can only be read here."), pre];
  },
};
