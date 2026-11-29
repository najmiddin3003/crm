import { activity } from "./activity"
import { auth } from "./auth"
import { centers } from "./centers"
import { common } from "./common"
import { enums } from "./enums"
import { errors } from "./errors"
import { finance } from "./finance"
import { infrastructure } from "./infrastructure"
import { nav } from "./nav"
import { notifications } from "./notifications"
import { pages } from "./pages"
import { sales } from "./sales"
import { settings } from "./settings"
import { shell } from "./shell"
import { table } from "./table"
import { users } from "./users"

/** O‘zbek (lotin) lug‘ati — barcha boshqa tillar uchun namuna (source of truth). */
export const uz = {
  common,
  enums,
  errors,
  activity,
  auth,
  nav,
  shell,
  notifications,
  table,
  pages,
  centers,
  infrastructure,
  sales,
  finance,
  users,
  settings,
} as const
