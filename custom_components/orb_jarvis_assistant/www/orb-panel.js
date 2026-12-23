// Page plein écran ouverte depuis la barre latérale : la carte, sans tableau de bord à créer.
class OrbJarvisPanel extends HTMLElement {
  set hass(hass) {
    this._hass = hass;
    if (this._card) this._card.hass = hass;
  }

  set panel(panel) {
    const config = JSON.stringify(panel?.config?.card || {});
    if (config === this._config) return;
    this._config = config;
    this._show();
  }

  async _show() {
    await customElements.whenDefined("orb-jarvis-card");
    if (!this._card) {
      this.style.cssText = "display:block;position:relative;height:100vh;height:100dvh;overflow:hidden;background:var(--primary-background-color)";
      this._card = document.createElement("orb-jarvis-card");
      const menu = document.createElement("button");
      menu.textContent = "☰";
      menu.setAttribute("aria-label", "Menu");
      menu.style.cssText =
        "position:absolute;top:12px;left:12px;width:44px;height:44px;border:0;border-radius:50%;background:#8882;color:var(--primary-text-color);font-size:20px;opacity:.5;z-index:10;cursor:pointer";
      menu.onclick = () => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
      this._card.setConfig({ ...JSON.parse(this._config), fullscreen: true });
      if (this._hass) this._card.hass = this._hass;
      this.append(this._card, menu);
      return;
    }
    this._card.setConfig({ ...JSON.parse(this._config), fullscreen: true });
  }
}
if (!customElements.get("orb-jarvis-panel")) customElements.define("orb-jarvis-panel", OrbJarvisPanel);
