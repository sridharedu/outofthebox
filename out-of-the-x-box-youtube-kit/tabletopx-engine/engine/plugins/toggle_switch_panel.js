/* Plugin: toggle_switch_panel (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "toggle_switch_panel",
    name: "Toggle Switch Panel",
    category: "systems_metaphors",
    aliases: ["switch"],
    tags: ["switch", "toggle", "on", "off", "control", "decision", "trigger"],
    moodAffinity: ["tension", "reveal", "analytical"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "switch_click",
    defaultSize: [250, 310],
    description: "Screwed-down mechanical rocker wall switch plate flipping smoothly from OFF to ON with glowing LED indicator.",
    propsSchema: {
      label: { type: "string", default: "KILL SWITCH" },
      off_label: { type: "string", default: "WAIT" },
      on_label: { type: "string", default: "SEND" },
      toggle_at: { type: "number", default: 1.4 },
    },
    sampleProps: {
      label: "ACCESS",
      off_label: "LOCKED",
      on_label: "OPEN",
      toggle_at: 1.3,
    },
    mount(ctx) {
      const { item } = ctx;
      const plate = U.el("div", { className: "rocker-plate" });
      ["screw-tl", "screw-tr", "screw-bl", "screw-br"].forEach((pos) => plate.appendChild(U.el("span", { className: `plate-screw ${pos}` })));
      plate.appendChild(U.el("div", { className: "switch-label" }, item.label || "CONTROL"));
      const slot = U.el("div", { className: "rocker-slot" });
      const toggle = U.el("div", { className: "rocker-paddle" });
      const led = U.el("span", { className: "rocker-led" });
      const stateText = U.el("span", { className: "rocker-state" }, item.off_label || "OFF");
      toggle.append(led, stateText);
      slot.appendChild(toggle);
      plate.appendChild(slot);
      U.addGrain(plate);
      return { node: plate, toggle, stateText };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const toggleAt = item.toggle_at !== undefined ? U.num(item.toggle_at) : U.num(item.enter_at, 0) + 1.0;
      const isOn = t >= toggleAt;
      const p = U.outBack(U.phase(t, toggleAt, 0.16), 1.35);
      const tilt = isOn ? U.lerp(-14, 14, p) : -14;
      state.toggle.classList.toggle("on", isOn);
      state.toggle.style.transform = `perspective(500px) rotateX(${tilt.toFixed(1)}deg)`;
      state.stateText.textContent = isOn ? (item.on_label || "ON") : (item.off_label || "OFF");
    },
  });
})();
