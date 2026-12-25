import { Photo } from "@/components/landing/Photo";

export type RoomLights = { left: boolean; right: boolean; all: boolean };

const SIZES = "(min-width: 1024px) 1400px, 110vw";

// One photograph, stacked: a dim copy underneath and a bright copy per lamp, masked to
// the light that lamp would throw. Turning a lamp on only fades its copy in.
export function LibraryRoom({ lights }: { lights: RoomLights }) {
  return (
    <div className="si-room">
      <div className="si-room-stage">
        <Photo id="brickLibrary" sizes={SIZES} className="si-room-dim" priority />
        {(["centre", "left", "right", "all"] as const).map((lamp) => (
          <div key={lamp} className="si-light" data-lamp={lamp} data-on={lamp === "centre" || lights[lamp]}>
            <Photo id="brickLibrary" sizes={SIZES} priority decorative />
          </div>
        ))}
      </div>
    </div>
  );
}
