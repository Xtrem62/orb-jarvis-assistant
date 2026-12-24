# Orb Jarvis Assistant

Un assistant vocal animé pour Home Assistant : une orbe qui écoute, répond à voix haute, agit sur la
maison et montre des cartes (météo, appareils, capteurs, caméras, piles, alarme).
*An animated voice assistant for Home Assistant. [English below](#english).*

![L'orbe avec l'heure, l'état de la maison et la carte météo](docs/orb-fr.jpg)

> Version de test. Demande Home Assistant 2026.12 ou plus récent.

## Installation

### 1. Préparer l'assistant vocal

L'orbe est le visage et la voix ; c'est l'assistant vocal de Home Assistant qui comprend et agit.

1. Ajoutez une IA dans **Paramètres → Appareils et services** (OpenAI, Google, Ollama…) avec **votre** compte.
   Dans ses réglages, activez **Contrôler Home Assistant : Assist**.
2. Dans **Paramètres → Assistants vocaux**, créez un assistant : choisissez cette IA comme agent, une
   reconnaissance vocale et une voix.
3. Dans l'onglet **Exposer**, choisissez les appareils, capteurs, caméras et agendas qu'il peut utiliser.

### 2. Installer Orb Jarvis Assistant

**Avec le Marketplace (conseillé).** C'est le nouveau nom de HACS, déjà présent dans Home Assistant. [![HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xtrem62&repository=orb-jarvis-assistant&category=integration)

1. Cliquez sur le bouton, ou **Paramètres → Marketplace → Ajouter grâce à un lien**, collez `https://github.com/Xtrem62/orb-jarvis-assistant`, type **Intégration**.
   La première fois, Home Assistant demande de relier un compte GitHub (gratuit) : suivez l'écran, puis recommencez.
2. Sur la page d'Orb Jarvis Assistant : **Installer**, puis redémarrez Home Assistant.

**Sans le Marketplace.** Copiez le dossier `custom_components/orb_jarvis_assistant` dans le dossier
`config/custom_components` de Home Assistant, puis redémarrez.

### 3. L'ajouter

[![Ajouter](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=orb_jarvis_assistant)

1. Cliquez sur le bouton, ou **Paramètres → Appareils et services → Ajouter une intégration → Orb Jarvis Assistant**.
2. Donnez-lui un nom, choisissez l'assistant vocal et, si vous voulez, la météo, l'alarme et une enceinte.
3. Rechargez la page : il est dans la barre latérale.
4. Touchez l'orbe et autorisez le micro, puis demandez « Quel temps fait-il ? ».

Pour tout changer, touchez la petite roue ⚙ en haut à droite de Jarvis (visible pour les administrateurs), puis la roue ⚙ de l'intégration. Vous pouvez aussi poser la carte
**Orb Jarvis Assistant** sur vos tableaux de bord : elle a sa propre page de réglages.

### 4. En plus, si vous voulez

- **Le réveiller par un mot** : installez l'application openWakeWord, choisissez le mot dans l'assistant vocal,
  puis cochez « Réveil par mot ».
- **Le réveiller en le regardant** : dans les réglages, mettez `3` secondes à « Réveil par le regard ».
- **Reconnaître les visages** : avec le réveil par le regard, touchez 👤 et apprenez un visage avec la caméra ou une photo.

### 5. Vérifier que tout marche

En plein écran, touchez 🩺 (visible pour les administrateurs) : le diagnostic teste l'adresse, le micro, la voix,
l'IA, le mot de réveil et la caméra, et dit quoi corriger.

### 6. Une tablette rien que pour lui

La tablette s'allume et Jarvis s'affiche tout seul, sans menu ni autre tableau de bord, avec seulement l'application Home
Assistant : **[suivre le guide tablette](docs/tablette.md)**.

## Ce qu'il sait faire

| | Dites par exemple |
|---|---|
| **Minuteurs** : compte à rebours autour de l'orbe, puis sonnerie | « Mets 10 minutes pour les pâtes » |
| **Rappels** à une heure donnée | « Rappelle-moi d'appeler le médecin demain à 9 h » |
| **Liste de courses** : exposez une liste de tâches à l'assistant | « Ajoute du lait à la liste » |
| **Musique** : pochette, pause, suivant, volume | « Mets de la musique dans le salon » |
| **Énergie** : graphique et appareils les plus gourmands, avec le tableau de bord Énergie | « On a consommé combien aujourd'hui ? » |
| **Messages sur téléphone** : une notification sur le téléphone de la personne | « Léa, range ta chambre », « Préviens tout le monde qu'on mange » |
| **Messages en face à face** : dits quand la caméra reconnaît la personne | « Laisse un message à Léa : bon anniversaire » |
| **Présence** : une carte avec la photo de chacun, en vert ou en rouge | « Qui est à la maison ? » |
| **Briefing** : météo, rendez-vous, alarme, portes et fenêtres | « Donne-moi le briefing » |

Dans les réglages (⚙) :

- **Famille** : ajoutez chaque personne avec son prénom. Choisissez sa **présence** (sa personne dans Home Assistant)
  pour « Qui est à la maison ? », et son **téléphone** (application Home Assistant avec les notifications autorisées)
  pour les messages. Il peut aussi dire bonjour à chacun, une fois par jour, avec ses propres agendas et ses devoirs,
  puis « te revoilà » s'il ne l'a pas vu depuis dix minutes. À un élève, il demande si ses devoirs sont faits.
- **Style** : huit couleurs, quatre formes d'orbe, ambiances Noël, Nouvel An, Saint-Valentin et Halloween.
- **Nuit** : écran sombre et voix plus basse entre deux heures.

Les minuteurs, rappels et messages continuent après un redémarrage de Home Assistant.

## Annonces prêtes à l'emploi

Il peut parler sans qu'on lui demande. Cliquez pour importer un modèle, puis remplissez ses champs :

| Annonce | |
|---|---|
| Porte ou fenêtre restée ouverte | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Fopenings_left_open.yaml) |
| Piles faibles, une fois par jour | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Flow_batteries.yaml) |
| Rappel (poubelles…) à une heure donnée | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Freminder.yaml) |
| On sonne à la porte | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Fdoorbell.yaml) |
| L'alarme s'est déclenchée, puis vos actions | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Falarm_triggered.yaml) |

Pour vos propres automatisations :

```yaml
action: orb_jarvis_assistant.announce
data:
  message: "Le lave-linge est terminé."
```

`switch.orb_jarvis_assistant_speaking` est allumé pendant qu'il parle.

## École (Pronote)

Avec l'intégration Pronote, ces scripts permettent de demander « Léa a des devoirs ? ». Créez-en un par élève,
avec exactement ce nom (le prénom sans accent), puis **exposez-le** à l'assistant vocal :

| | Identifiant | |
|---|---|---|
| Devoirs | `script.devoirs_prenom` | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fscript%2Forb_jarvis_assistant%2Fpronote_devoirs.yaml) |
| Notes | `script.notes_prenom` | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fscript%2Forb_jarvis_assistant%2Fpronote_notes.yaml) |
| Emploi du temps | `script.emploi_du_temps_prenom` | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fscript%2Forb_jarvis_assistant%2Fpronote_emploi_du_temps.yaml) |

## Ça ne marche pas ?

| Problème | À vérifier |
|---|---|
| Le micro ne marche pas | Il faut une adresse en `https` ou l'application Home Assistant, et l'autorisation du micro |
| Il répond mais n'agit pas | « Contrôler Home Assistant : Assist » dans l'IA, et l'appareil exposé |
| Pas de son | Touchez l'orbe une fois : le navigateur attend un premier toucher |
| Il n'est pas dans la barre latérale | Rechargez la page en vidant le cache, ou fermez et rouvrez l'application |
| Une annonce n'est pas dite | La page doit être ouverte et visible sur un appareil |

## Vie privée

- Regard et visages sont analysés dans l'appareil. Aucune photo n'est gardée ni envoyée : seule une empreinte en
  chiffres est enregistrée dans votre Home Assistant. Demandez l'accord des personnes concernées.
- Les outils d'analyse d'image sont téléchargés depuis jsDelivr et Google, seulement si le regard est activé.
- Ce que vous dites, et ce que l'IA lit pour répondre (rendez-vous, capteurs, prénom reconnu…), est envoyé aux
  services choisis dans votre assistant vocal.
- Un message laissé à quelqu'un est dit à voix haute devant l'écran qui reconnaît son visage. La reconnaissance peut
  se tromper : n'y mettez rien de confidentiel.
- Toute personne qui parle à l'assistant peut demander qui est à la maison ou envoyer un message, un visiteur aussi.
  Laissez ces champs vides si vous ne le voulez pas. La présence suit les téléphones, pas les personnes.
- Reconnaître un visage n'est **pas** une sécurité : n'ouvrez rien et ne désarmez rien avec.

## English

![The orb with the time, the state of the home and the weather card](docs/orb-en.jpg)

An orb that listens, answers out loud, controls your home and shows cards. Test version, needs Home Assistant
2026.12 or newer. The screen follows the language of your profile (English or French).

1. **Prepare the voice assistant.** Add an AI (OpenAI, Google, Ollama…) with your own account and turn on
   **Control Home Assistant: Assist**. In **Settings → Voice assistants**, create an assistant with this agent, a
   speech-to-text and a voice, and expose your devices, cameras and calendars.
2. **Install.** [![HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xtrem62&repository=orb-jarvis-assistant&category=integration) Or **Settings → Marketplace → Add from a link** (the new name of HACS), `https://github.com/Xtrem62/orb-jarvis-assistant`, type **Integration**. The first time, you are asked to connect a free GitHub account. Install, then restart.
   Without the Marketplace, copy `custom_components/orb_jarvis_assistant` into `config/custom_components` and restart.
3. **Add it.** [![Ajouter](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=orb_jarvis_assistant) Reload the page: it is in the sidebar. Tap the orb and allow the microphone.
   To change anything, administrators can tap the small ⚙ at the top right, then the ⚙ of the integration.

The microphone needs `https` or the companion app. Optional: wake word (openWakeWord), wake by looking, face
recognition (👤 button). In full screen, administrators can tap 🩺 to check the microphone, voice, AI and camera.

**Wall tablet:** [open Jarvis by itself at start-up, with no menu and no other dashboard](docs/tablette.md#a-tablet-just-for-jarvis).

It can also do timers (“10 minutes for the pasta”) and reminders, your shopping list (expose a to-do list), music
controls, an energy chart (needs the Energy dashboard), messages sent to a phone (“Léa, tidy your room”) or said when
the camera recognises someone (“leave a message for Léa”), who is home, and a daily briefing. For phones and presence, add
each person under **Family** in the settings: anyone speaking to the assistant can then use them, so leave them empty if
you do not want that. The settings offer a personal greeting, colours, orb shapes, festive looks (Christmas, New
Year, Valentine, Halloween), “welcome back” when it sees someone again, and a night mode.

| Ready-made announcements | |
|---|---|
| Door or window left open | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Fopenings_left_open.yaml) |
| Low batteries, once a day | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Flow_batteries.yaml) |
| Reminder (bins…) at a given time | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Freminder.yaml) |
| Someone is at the door | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Fdoorbell.yaml) |
| Alarm triggered, then your own actions | [![Importer](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FXtrem62%2Forb-jarvis-assistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Forb_jarvis_assistant%2Falarm_triggered.yaml) |

Change the message field to English after importing. For your own automations, use the action
`orb_jarvis_assistant.announce` with a `message`.

Images are analysed on the device and no photo is kept. What you say, and what the AI reads to answer, goes to the
services chosen in your voice assistant. Face recognition is not a security feature: do not leave confidential messages.

This project is not affiliated with Marvel, Disney or Home Assistant. MIT licence.
