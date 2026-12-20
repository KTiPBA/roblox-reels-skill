import React from "react";
import { Composition } from "remotion";
import { CloudTown } from "./town/CloudTown";
import { TOTAL, FPS } from "./town/story";
export const Root: React.FC = () => (
  <Composition id="CloudTown" component={CloudTown} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} />
);
