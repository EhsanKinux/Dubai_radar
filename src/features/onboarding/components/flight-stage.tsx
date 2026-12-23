"use client";

import { useEffect, useRef, useState } from "react";

import { Picture } from "@/shared/ui/picture";

import { flightPictures, storeyPicture } from "../data/pictures";
import { towerBands } from "../data/tower-bands";
import { ScenePicture } from "./scene-picture";
import "./flight.css";

/**
 * What the camera sees on its way from the city to one tower to the window of a
 * home. The pictures are our own, drawn from the outlines and heights the app
 * knows (docs/DECISIONS.md, ADR-034).
 *
 * The way itself is tied to the finger: `flight.css` binds every layer to the
 * scroll position of the slides. On arrival each step has one short moment (the
 * lights come on, the light climbs the tower, the sun goes down) and then rests;
 * which step it is stands in `data-step` on the page (`OnboardingFlow`).
 */
export function FlightStage() {
  const first = useRef<HTMLImageElement>(null);
  /** The rest loads once the first picture is there, so nothing competes with it. */
  const [rest, setRest] = useState(false);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    // It may have loaded before React took over the page.
    if (first.current?.complete) setRest(true);
  }, []);

  return (
    <div aria-hidden="true" data-lit={lit || undefined} className="flight-stage">
      <div className="flight-sky">
        <div className="flight-world">
          <div className="flight-city">
            <ScenePicture ref={first} first files={flightPictures.cityDusk} onLoad={() => setRest(true)} />
            {rest ? (
              <>
                <div className="flight-night-near">
                  <ScenePicture files={flightPictures.cityNight} />
                </div>
                <div className="flight-night-all">
                  <ScenePicture files={flightPictures.cityNight} onLoad={() => setLit(true)} />
                </div>
              </>
            ) : null}
            <span className="flight-pulse" />
            <span className="flight-pulse" />
          </div>

          {rest ? (
            <>
              <div className="flight-tower">
                <div className="flight-tower-picture">
                  <ScenePicture files={flightPictures.tower} />
                  <Bands points={towerBands.tall} className="landscape:hidden" />
                  <Bands points={towerBands.wide} className="portrait:hidden" />
                </div>
                <div className="flight-storey">
                  <Picture files={storeyPicture} fetchPriority="low" className="block w-full" />
                </div>
              </div>

              <div className="flight-home">
                <div className="flight-view">
                  <ScenePicture files={flightPictures.viewDay} />
                  <div className="flight-sunset">
                    <ScenePicture files={flightPictures.viewSunset} />
                  </div>
                </div>
                <div className="flight-room">
                  <ScenePicture files={flightPictures.room} />
                  <span className="flight-lamp" />
                </div>
              </div>
            </>
          ) : null}
        </div>
        <span className="flight-glow" />
      </div>
      <span className="flight-shade" />
      <span className="flight-shade-more" />
    </div>
  );
}

/** Storeys that light up from the ground upwards. */
function Bands({ points, className }: { points: readonly string[]; className: string }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`absolute inset-0 size-full ${className}`}>
      {points.map((outline, index) => (
        <polygon
          key={outline}
          points={outline}
          className="flight-band"
          style={{ "--band": index } as React.CSSProperties}
        />
      ))}
    </svg>
  );
}
