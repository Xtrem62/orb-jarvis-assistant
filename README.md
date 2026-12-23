# Orb Jarvis Assistant

Un assistant vocal animé pour Home Assistant : une orbe qui écoute, répond à voix haute, agit sur la
maison et montre des cartes (météo, appareils, capteurs, caméras, piles, alarme).
*An animated voice assistant for Home Assistant. [English below](#english).*

> Version de test. Demande Home Assistant 2026.12 ou plus récent.

## Installer

1. HACS → ⋮ → **Dépôts personnalisés** : `https://github.com/Xtrem62/orb-jarvis-assistant`, type **Intégration**.
2. Téléchargez **Orb Jarvis Assistant**, puis redémarrez Home Assistant.
3. **Paramètres → Appareils et services → Ajouter une intégration → Orb Jarvis Assistant**.
4. Rechargez la page : l'assistant est dans la barre latérale.

Tout se change ensuite avec le bouton ⚙ de l'intégration. Une carte à poser sur vos tableaux de bord est
aussi installée (**Orb Jarvis Assistant** dans la liste des cartes), avec sa propre page de réglages.

## Avant de lui parler

- **Un assistant vocal** (Paramètres → Assistants vocaux) avec une reconnaissance vocale, un agent et une voix.
  Pour des réponses intelligentes, l'agent est une IA (OpenAI, Google, Ollama…) avec **votre** compte, et
  « Contrôler Home Assistant : Assist » activé. L'intégration lui donne seule ses consignes et ses outils.
- **Les appareils à piloter** doivent être exposés aux assistants vocaux, les caméras aussi.
- **Le micro et la caméra** demandent une adresse en `https` ou l'application Home Assistant.
- **Réveil par mot** : installez openWakeWord et choisissez le mot dans l'assistant vocal.

## Le faire parler

```yaml
action: orb_jarvis_assistant.announce
data:
  message: "Le lave-linge est terminé."
```

`switch.orb_jarvis_assistant_speaking` est allumé pendant qu'il parle.

## Vie privée

- Regard et visages sont analysés dans l'appareil. Aucune photo n'est gardée ni envoyée : seule une empreinte en
  chiffres est enregistrée dans votre Home Assistant. Demandez l'accord des personnes concernées.
- Les outils d'analyse d'image sont téléchargés depuis jsDelivr et Google, seulement si le regard est activé.
- Ce que vous dites est envoyé aux services choisis dans votre assistant vocal.
- Reconnaître un visage n'est **pas** une sécurité : n'ouvrez rien et ne désarmez rien avec.

## Limites

L'écran de l'assistant et la reconnaissance des questions (cartes) sont en français pour l'instant.

## English

1. HACS → ⋮ → **Custom repositories**: `https://github.com/Xtrem62/orb-jarvis-assistant`, type **Integration**.
2. Download **Orb Jarvis Assistant** and restart Home Assistant.
3. **Settings → Devices & services → Add integration → Orb Jarvis Assistant**, then reload the page.

You need a voice assistant (speech-to-text, an agent, a voice), devices exposed to it, and `https` or the
companion app for the microphone. The settings are in English; the assistant's own screen is still in French.
Face recognition runs on the device and is not a security feature.

This project is not affiliated with Marvel, Disney or Home Assistant. MIT licence.
