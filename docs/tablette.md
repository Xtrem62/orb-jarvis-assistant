# Une tablette rien que pour Jarvis

*[English below](#a-tablet-just-for-jarvis).*

La tablette s'allume, Home Assistant s'ouvre tout seul sur l'orbe, et il n'y a ni menu ni autre tableau de bord.
Tout se fait avec l'application Home Assistant (gratuite), sans autre application.

Faites les étapes **dans l'ordre** : à la fin, le menu disparaît de la tablette.

## 1. Le tableau de bord (depuis un ordinateur, compte administrateur)

1. **Paramètres → Tableaux de bord → Ajouter un tableau de bord → Nouveau tableau de bord vide**. Nommez-le « Jarvis tablette ».
2. Ouvrez-le, touchez le crayon, puis **⋮ → Éditeur de configuration brute**. Remplacez tout par :

```yaml
views:
  - title: Jarvis
    type: panel
    cards:
      - type: custom:orb-jarvis-card
        name: JARVIS
        fullscreen: true
```

Le crayon de la carte ouvre ensuite sa page de réglages : réveil par mot, réveil par le regard, style, nuit…

## 2. Le compte de la tablette

1. **Paramètres → Personnes → Ajouter une personne** : par exemple « Tablette ».
2. Activez **Autoriser la connexion**, choisissez un mot de passe, et laissez **Administrateur désactivé**.
   Si la tablette reste à la maison, activez aussi **Accès local uniquement**.

## 3. L'application sur la tablette Android

1. Installez l'application **Home Assistant** et connectez-vous avec le compte « Tablette ».
2. Touchez le nom du compte en bas du menu, puis **Apparence → Tableau de bord → Jarvis tablette**.
3. Ouvrez Jarvis, touchez l'orbe et autorisez le micro (et la caméra pour le réveil par le regard).
4. Dans le menu, ouvrez **Paramètres de l'application** et activez :

| Réglage | À quoi il sert |
|---|---|
| **Écran d'accueil de l'appareil** (*Device home screen*) → autoriser comme application d'accueil (*Allow as home app*), puis **changer d'application d'accueil** (*Change home app*) → **Home Assistant** | Ouvre Home Assistant au démarrage et avec le bouton d'accueil |
| **Plein écran** (*Fullscreen*) | Cache les barres d'Android |
| **Garder l'écran allumé** (*Keep screen on*) | Jarvis n'écoute et ne regarde que si l'écran est allumé |
| **Toujours afficher la première vue** (*Always show first view when opening app*) | Revient sur Jarvis à chaque ouverture |

5. Dans les réglages d'**Android**, mettez le verrouillage de l'écran sur **Aucun**. Sinon, il faut déverrouiller la
   tablette après chaque démarrage.

Les noms peuvent changer un peu selon la version de l'application et la marque de la tablette.

## 4. Enlever le menu et les autres pages

1. Installez **Kiosk Mode** : [![Ouvrir](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=NemesisRE&repository=kiosk-mode&category=plugin)
   ou **Paramètres → Marketplace → kiosk-mode**.
2. Depuis l'ordinateur, rouvrez l'**Éditeur de configuration brute** du tableau « Jarvis tablette » et ajoutez tout en haut :

```yaml
kiosk_mode:
  non_admin_settings:
    kiosk: true
```

3. Fermez puis rouvrez l'application sur la tablette : le menu et la barre du haut ont disparu. Les comptes
   administrateurs les gardent.

**Encore plus strict :** dans **Paramètres → Tableaux de bord**, passez les autres tableaux en **Administrateur
uniquement**. La tablette revient alors sur Jarvis même si on lui demande une autre page. Attention : les autres comptes
non administrateurs de la maison ne les verront plus non plus.

## 5. Vérifier

Éteignez complètement la tablette, puis rallumez-la : Jarvis doit s'afficher sans rien toucher.

| Problème | Solution |
|---|---|
| L'écran d'accueil Android s'affiche | Refaites « changer d'application d'accueil » et choisissez Home Assistant |
| Un autre tableau de bord s'ouvre | Refaites le point 2 de l'étape 3 avec le compte « Tablette » |
| Le menu est encore là | Le compte est administrateur, ou l'application n'a pas été relancée |
| Il ne parle pas après un redémarrage | Touchez l'orbe une fois |

**Revenir en arrière :** depuis l'ordinateur, enlevez les trois lignes `kiosk_mode`. Pour retrouver l'accueil normal,
choisissez une autre application d'accueil dans les réglages d'Android (**Applications → Applications par défaut**).

**À savoir :** cela garde la tablette sur Jarvis, mais ce n'est pas un verrou de sécurité. Quelqu'un peut encore ouvrir
les réglages d'Android en glissant depuis le haut de l'écran.

## iPad

L'application a son propre **mode kiosque** : **Paramètres de l'application → Kiosk mode**. Activez-le, choisissez le
tableau « Jarvis tablette », cachez la barre latérale et gardez l'écran allumé. Les étapes 1 et 2 restent les mêmes et
Kiosk Mode n'est pas nécessaire. L'iPad ne rouvre pas l'application tout seul après un redémarrage.

---

# A tablet just for Jarvis

The tablet starts, Home Assistant opens by itself on the orb, and there is no menu and no other dashboard. It only needs
the free Home Assistant app. Follow the steps **in order**: the menu disappears from the tablet at the end.

1. **Dashboard (computer, administrator).** **Settings → Dashboards → Add dashboard → New dashboard from scratch**, named
   “Jarvis tablet”. Open it, tap the pencil, then **⋮ → Raw configuration editor**, and paste the first block above.
2. **Account.** **Settings → People → Add person**, “Tablet”. Turn on **Allow login** and leave **Administrator off**.
3. **Android app.** Log in with this account. Tap its name at the bottom of the menu, then **Appearance → Dashboard →
   Jarvis tablet**. Tap the orb and allow the microphone. Then, in **App settings**:
   - **Device home screen → Allow as home app**, then **Change home app → Home Assistant**: opens at start-up;
   - turn on **Fullscreen**, **Keep screen on** and **Always show first view when opening app**;
   - in the Android settings, set the screen lock to **None**.
4. **Remove the menu.** Install [Kiosk Mode](https://my.home-assistant.io/redirect/marketplace_repository/?owner=NemesisRE&repository=kiosk-mode&category=plugin)
   (or **Settings → Marketplace → kiosk-mode**), add the `kiosk_mode` block above at the top of the dashboard
   configuration, then restart the app. Administrators keep the menu. To be stricter, make the other dashboards
   **Admin-only**: this also hides them from your other non-administrator accounts.
5. **Check.** Turn the tablet fully off and on: Jarvis shows without touching anything. If it does not speak, tap the orb once.

To undo, remove the `kiosk_mode` lines from a computer and pick another home app in the Android settings. This keeps the
tablet on Jarvis but is not a security lock: the Android settings can still be opened from the top of the screen.

**iPad:** use the app's own **Kiosk mode** (**App settings → Kiosk mode**) with this dashboard instead of step 4. An iPad
does not reopen the app by itself after a restart.
