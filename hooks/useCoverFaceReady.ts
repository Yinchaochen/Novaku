import { useEffect, useState } from 'react';

import { coverFaceLoaded, loadCoverFace, type CoverFace } from '../lib/coverFonts';

/**
 * Whether a cover may set text in this face yet. A Chinese face is loaded the
 * first time a cover asks for it; until then the cover draws in the system
 * face and redraws when the load lands. The answer comes from expo-font every
 * render, never from stale state, so a face that is not registered is never
 * handed to a Text (iOS warns on an unknown family).
 */
export function useCoverFaceReady(face: CoverFace | null): boolean {
  const [, redraw] = useState(0);
  const loaded = coverFaceLoaded(face);
  useEffect(() => {
    if (!face || loaded) return;
    let live = true;
    loadCoverFace(face).then(
      () => {
        if (live) redraw((n) => n + 1);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [face, loaded]);
  return loaded;
}

/**
 * The same for every face a cover draws with: asks for the ones not loaded
 * yet and redraws once they all land. The cover reads `coverFaceLoaded` as it
 * renders, so until then it sets those strings in the system face.
 */
export function useCoverFacesReady(faces: readonly CoverFace[]): void {
  const [, redraw] = useState(0);
  const missing = faces.filter((face) => !coverFaceLoaded(face)).join('|');
  useEffect(() => {
    if (!missing) return;
    let live = true;
    Promise.all(missing.split('|').map((face) => loadCoverFace(face as CoverFace))).then(
      () => {
        if (live) redraw((n) => n + 1);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [missing]);
}
