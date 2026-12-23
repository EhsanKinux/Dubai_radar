import { messages } from "@/shared/i18n";

import { explorePictures } from "./pictures";

const names = messages.home.explore;

/** Towers everyone knows. Each picture is drawn from this very building, so the two belong together. */
export const exploreTowers = [
  { id: "burj-khalifa-downtown-dubai", ...names.burjKhalifa, picture: explorePictures.burjKhalifa },
  { id: "atlantis-the-royal-palm-jumeirah", ...names.atlantis, picture: explorePictures.atlantis },
  { id: "princess-tower-dld-dubai-marina", ...names.princessTower, picture: explorePictures.princessTower },
];
