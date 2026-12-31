# EQ Tool: design

Status: waiting for approval. Only the throwaway microphone test in `mic-test/` exists so far.

## What it is and why
A free web page for an iPhone 17 that measures a sound system (car, home theater), averages many
measurements into one "real" curve, compares it to a target curve, and says what to change on the
system's own controls. The owner wants HouseCurve's core features without paying $99 a year for an Apple
developer membership.

## Decided by the owner
- Free web page; no paid Apple membership.
- A second device plays the test sound while the iPhone listens.
- Hosted free on GitHub, with a public project.
- Advice for bass/mid/treble controls and for a 4-band EQ.
- Average many measurements; show real, target and adjustments.

## Goals
- Someone with no audio training can go from opening the page to a knob setting.
- Repeating a measurement without moving anything gives nearly the same curve.
- The page is honest about where the phone's microphone can't be trusted.

## Not in this version
Choosing the front or rear microphone (Safari doesn't offer it), speaker time alignment, automatic control
of receivers, filter export for miniDSP or Roon, accounts, syncing between devices.

## It would be a failure if
- It gives confident deep bass advice the microphone can't support.
- It recommends large boosts that could strain speakers.
- It copies HouseCurve's name, artwork or wording. Only the features are the model.

## Approaches considered
| Approach | Trade-off |
|---|---|
| **A. Web page, second device plays (picked)** | Free, no install. Needs a second device. No microphone choice. |
| B. Web page plays the sound itself | One device, but opening the microphone can change Bluetooth or CarPlay audio. |
| C. iPhone app with a free Apple account | Microphone choice, but needs a Mac and a reinstall about every 7 days. |

## Step 1: microphone test
The owner runs `mic-test/` on the iPhone. It checks whether Safari fades steady sound, changes loudness, or
removes treble.
- All good: build the rest as below.
- Loudness changes or fading: use the sweep only and re-check. If it still distorts, stop and revisit C.
- Treble missing: repeat with another speaker. If it is still missing, mark that range as not measurable.

## How it works for the user
1. **Systems.** A list such as "Car" and "Home theater". Each saves its controls, target and sessions.
   Controls are bass/mid/treble, 4-band EQ, or both. Each control has a minimum, maximum and step size.
   4-band controls also have a center frequency, entered from the EQ's labels.
2. **Measure.** The second device opens the page's Play screen or uses the downloaded track (USB stick).
   The iPhone shows a level meter and finds the track by its chirps. After each take the user moves the
   phone to the next spot. 5 to 7 spots are suggested; there is no upper limit.
3. **Takes.** Each take is marked good, noisy, clipped or incomplete. Only good takes join the average. Any
   take can be removed, and the curves update at once.
4. **Curves.** The real curve with the target over it, 20 Hz to 20 kHz. Less certain ranges are shaded.
   Individual takes can be shown faintly behind.
5. **Target.** Presets: flat, gentle bass boost, car. Drag points to adjust; save per system.
6. **Adjustments.** Settings in the system's own terms, such as "Bass -2, Mid 0, Treble +1", with the
   predicted curve. Advice for bass/mid/treble and for the 4-band EQ can each be shown.
7. **Check again.** Measure after changing the settings, and compare before with after.

## Rules that matter
- **Sweep:** logarithmic, 20 Hz to 20 kHz, with a chirp before and after to locate it.
- **Averaging:** in decibels, after matching each take's overall level from 500 Hz to 2 kHz.
- **Smoothing:** 1/6 octave for display, 1/3 octave for advice.
- **Target position:** the target is shifted up or down to best fit the trusted range, so overall volume
  never counts as an error.
- **Trusted range:** 100 Hz to 4 kHz at full weight; 60 to 100 Hz and 4 to 10 kHz at reduced weight;
  outside that, no influence on advice. The starting range comes from a forum user's reading of an
  iPhone 16 Pro measurement, not an iPhone 17. A microphone calibration file, or a comparison with a
  calibrated microphone, can widen it.
- **Noise:** any range less than 10 dB above the room's background noise is ignored in that take.
- **Advice:** choose the control settings that leave the smallest weighted error, within each control's
  limits and steps. Prefer cuts. Boosts stop at +4 dB unless the user raises the limit. Narrow dips are not
  boosted. A change that improves the result by less than 0.5 dB is not suggested.
- **Controls:** until learned, bass and treble are modelled as shelves at 100 Hz and 10 kHz, mid as a
  broad peak at 1 kHz, and 4-band controls as peaks one octave wide at their entered frequencies.
- **Learning a control (optional):** measure with it at 0 and then raised, without moving the phone. The
  difference replaces the model. The microphone's own errors cancel out in this comparison.
- **Loudness safety:** ask the user to start quiet. The track never exceeds half of full scale.

## Storage and privacy
Everything is saved in the browser on the phone. Recordings are discarded once their curve is calculated.
The page can export and import a backup file, because Safari may clear saved data. No analytics and no
outside services. After the first visit the page works without a signal, for use in a parked car.

## Left to the builder
Plain HTML, CSS and JavaScript with no build step, so GitHub can host it directly. The maths is kept
separate from the screens and is tested with simulated rooms, known EQ settings, noise and clipping.
Visual design, chart drawing and file layout are open.

## Calls made without asking
Preset names, the 5 to 7 spot suggestion, the +4 dB boost limit, trusted-range weights, smoothing widths,
backup files and offline use.
