import type { ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";

/**
 * Scenes: a tall block whose stage holds still while the scroll moves it.
 * Everything is scroll-driven CSS in globals.css ("Scenes") and only
 * transform and opacity change, so the browser runs it off the main thread
 * and the scroll itself is never touched. Browsers without scroll timelines,
 * short screens and reduced motion get the plain layout underneath.
 */

/** Four paper panels that slide away: a picture opening from a held frame. */
export function Shutters() {
  return (
    <div aria-hidden="true" className="shutters">
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

/** One photograph that opens to the full screen while two short lines pass over it. */
export function PhotoScene({ photo, alt, lines, position = "" }: { photo: StaticImageData; alt: string; lines: [string, string]; position?: string }) {
  return (
    <div className="scene scene-photo">
      <div className="scene-stage">
        <div className="scene-picture relative aspect-[4/5] overflow-clip sm:aspect-[3/2]">
          <Image src={photo} alt={alt} fill sizes="(max-width: 47.99rem) 135vw, 100vw" placeholder="blur" className={`scene-drift object-cover ${position}`.trim()} />
        </div>
        <div aria-hidden="true" className="scene-veil" />
        <Shutters />
        <SceneLines lines={lines} />
      </div>
    </div>
  );
}

export function SceneLines({ lines }: { lines: [string, string] }) {
  return (
    <div className="scene-lines px-6 pt-8 sm:px-8 lg:px-14">
      {lines.map((line) => (
        <p key={line} className="text-balance font-serif text-2xl font-light text-sumi">
          {line}
        </p>
      ))}
    </div>
  );
}

/** A photograph across the page that opens as it arrives, without holding the page. */
export function OpenPicture({ photo, alt, position = "", children }: { photo: StaticImageData; alt: string; position?: string; children?: ReactNode }) {
  return (
    <figure className="open-picture relative aspect-[4/5] overflow-clip sm:aspect-[2/1]">
      <Image src={photo} alt={alt} fill sizes="100vw" placeholder="blur" className={`cine object-cover ${position}`.trim()} />
      <Shutters />
      {children}
    </figure>
  );
}
