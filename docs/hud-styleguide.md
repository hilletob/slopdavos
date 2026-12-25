# HUD-Styleguide

Wie Anzeigen in GTA Davos aussehen und wo sie stehen. Die Bausteine: `js/hud-kit.js` und `css/hud.css`, die Tokens: `:root` in
`css/style.css`. Alles zum Anschauen: `python3 tools/serve.py 8780`, dann `http://127.0.0.1:8780/tools/hud-lab/` (Reiter «Styleguide»).

## Fünf Regeln

1. **Das Spiel hat das Bild.** Die Bildmitte bleibt frei: auf dem Handy von 30 bis 60 % der Höhe, am Desktop das mittlere Drittel.
2. **Eine Mission, ein Panel, höchstens drei Zeilen.** Was man nicht während der Fahrt braucht, steht im Briefing oder am Schluss.
3. **Kein Baustein kennt seine Pixel.** Er kommt in einen Platz (`top` oder `dock`), dort stapelt sich alles von selbst.
4. **Farbe heisst etwas.** Gelb: jetzt wichtig oder aktiv. Grün: gut. Rot: Fehler oder Gefahr. Blau: weder noch (Wasser, Wind, Ladung).
5. **Der Text passt zum Gerät.** Auf dem Handy heisst der Knopf, wie er angeschrieben ist, nie «Space» oder «(E)».

## Plätze

| Platz | Desktop | Handy | Inhalt, von oben |
|---|---|---|---|
| `top` | oben links unter der Marke, 300 px | oberste Zeile, dann volle Breite | Missionsstreifen, Auftrag oder Kompass, Missionspanel, Kurzmeldung |
| `dock` | unten Mitte über der Tastenleiste | über den Daumenknöpfen | wer spricht, Werte, Auswahl, der Moment zum Drücken |

`place(slot, node, kind)` ordnet ein. Die Höhe der Daumenknöpfe misst `js/touch-controls.js` und schreibt sie in `--touch-clear`.
Die Kurzmeldung steht am Desktop in der Mitte oben, auf dem Handy unter dem Missionspanel. Es gibt immer nur eine, die neuste.

## Grössen

`js/hud-size.js` setzt Klassen auf dem Body. Andere Media Queries braucht eine Anzeige nicht.

- `.is-compact`: Fenster bis 820 px breit oder Touchscreen
- `.is-short`: bis 500 px hoch, also das quer gehaltene Handy

## Tokens

| Zweck | Token |
|---|---|
| Schrift | `--font-sans` (Inter), Zahlen mit `tabular-nums` |
| Grössen | `--t-1` 11 px Beschriftung · `--t-2` 12.5 px Text · `--t-3` 15 px Betontes · `--t-4` 20 px Wert, Meldung · `--t-5` 27 px Punkte |
| Text | `--text`, `--text-2` (Nebensache), `--text-3` (nur Hilfstexte in Dialogen) |
| Töne | `--taxi`, `--ok`, `--warn`, `--bad`, `--info`; in den Bausteinen `tone: 'gold' \| 'ok' \| 'warn' \| 'bad' \| 'info' \| ''` |
| Flächen | Klasse `.panel` (Glas), `--glass-strong` für Text direkt über dem Bild, `--well` für den Grund von Balken und Chips |
| Ebenen | `--z-hud` 10 · `--z-dock` 13 · `--z-room` 38 · `--z-dialog` 45 |

Datenfarben dürfen eigene sein, wenn sie etwas unterscheiden, das im Spiel diese Farbe hat: Teams, Triage-Schilder, Bestellungen.

## Bausteine

| Baustein | Wofür |
|---|---|
| `missionPanel(run, { points, mult, left, rows, road, stats })` | Punkte, Multiplikator, Balken, was als Nächstes kommt, Werte |
| `meter({ label, tone, band, over, needle })` | ein Balken allein, mit gutem Bereich oder Zeiger |
| `timingBar(run)` | drücken oder loslassen im richtigen Moment, oder drei Schläge |
| `choiceCards(run, { onPick })` | eine Frage mit Antworten zum Tippen |
| `speech(run, name)` | was jemand sagt |
| `dockPanel(run, { stats, rows, label })` | Werte unten: Tempo, Neigung, Limite |
| `hudSay(text, tone, sekunden)` | was gerade passiert ist |
| `hudTag(run)` | ein Schild über einem Ort im Bild; die Mission rechnet den Bildpunkt aus |

Die älteren Namen (`rescueHud`, `snowHud`, `handBar`, `createToast`, `Badges`, `Speech`) sind dünne Hüllen über denselben Teilen.

## Mindestmasse

- Schrift nie unter 11 px, Tippziele auf dem Handy 44 × 44 px.
- Nichts ausserhalb der Safe Area, nichts über den Daumenknöpfen oder dem Stick.
- Oben enden die Anzeigen auf dem Handy bei höchstens 130 px plus Notch, solange kein Hinweis steht.

## Steuerung

Dieselbe Sache hat überall dieselbe Taste und denselben Platz. Die Rollen stehen in `js/actions.js` (`ROLES`), eine Mission
schreibt `role: 'act'` statt Tasten, Gamepad-Knopf und Grösse.

| Rolle | Taste | Gamepad | Touch |
|---|---|---|---|
| `act` Handlung | Space | A | grosser Knopf |
| `second` zweite Handlung | E | B | grosser Knopf daneben |
| `fast` schneller | Shift | X | grosser Knopf |
| `look` genau hinsehen, Übersicht | C | Y | kleiner Knopf |
| `low` ducken, leise | Q | D-Pad unten | kleiner Knopf |
| `horn`, `blue` | B, K | L3, D-Pad rechts | kleiner Knopf |

## Prüfen

`npm run hud:check` geht durch alle Missionen und meldet, was zu viel verdeckt, sich überlappt, abgeschnitten, zu klein oder ausserhalb
ist und welcher Text auf dem Handy eine Taste nennt. Einzelne Anzeige: `--only snow-blower --devices iphone,quer --lang de,en`.
