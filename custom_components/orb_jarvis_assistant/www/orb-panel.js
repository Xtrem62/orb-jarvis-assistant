// Page plein écran ouverte depuis la barre latérale : la carte, sans tableau de bord à créer.
class OrbJarvisPanel extends HTMLElement {
  set hass(hass) {
    this._hass = hass;
    if (this._card) this._card.hass = hass;
  }

  set panel(panel) {
    this._refresh(panel?.config?.version);
    const config = JSON.stringify(panel?.config?.card || {});
    if (config === this._config) return;
    this._config = config;
    this._show();
  }

  // Après une mise à jour, le navigateur peut garder l'ancienne page : on la recharge, une seule fois par version.
  async _refresh(version) {
    if (!version || version === this._checked) return;
    this._checked = version;
    await customElements.whenDefined("orb-jarvis-card");
    await new Promise((r) => setTimeout(r, 1500)); // laisse finir le chargement des fichiers
    if (window.orbJarvisVersion === version) return;
    try {
      if (sessionStorage.getItem("orbJarvisReload") === version) return;
      sessionStorage.setItem("orbJarvisReload", version);
    } catch (e) {
      return; // sans mémoire, on risquerait de recharger sans fin
    }
    try {
      await window.caches?.delete("navigation-cache"); // sinon un serveur lent redonne l'ancienne page
    } catch (e) {}
    location.reload();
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
