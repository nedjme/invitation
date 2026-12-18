/*
 * Optional recorded sounds. Every effect is synthesised in the browser by
 * default (see ./engine.ts). To use a real recording instead, put the file in
 * public/audio/sfx/ and list it here — e.g.  accept: "/audio/sfx/accept.mp3".
 *
 *   ambience  the envelope arriving                                ~3 s
 *   flip      the envelope turning over                            ~0.8 s
 *   press     a thumb pressing the warm wax (hold to break)        ~1 s
 *   seal      the brass seal breaking                              ~1.5 s
 *   unfold    the letter unfolding                                 ~1.5 s
 *   lines     golden geometric lines being drawn                   ~2.5 s
 *   emblem    the N × A emblem completing                          ~2 s
 *   reveal    stepping into the ivory invitation                   ~2.5 s
 *   paper     a soft paper / material touch                        <0.5 s
 *   accept    "Yes, with pleasure!" is chosen                      ~2 s
 *   stamp     the guest's seal pressed onto their reply            ~1.5 s
 *   whoosh    the sealed reply flying away                         ~1 s
 *   confirm   the reply is sent — final scene                      ~3 s
 *
 * Background music is chosen in Admin → Settings → Sound & music (the
 * recorded tracks are listed in ./tracks.ts).
 */
export type Sfx = "ambience" | "lines" | "emblem" | "reveal" | "paper" | "accept" | "confirm" | "flip" | "seal" | "unfold" | "press" | "stamp" | "whoosh";

export const SFX_FILES: Partial<Record<Sfx, string>> = {};
