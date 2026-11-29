import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/** Tailwind klasslarini birlashtiradi va to'qnashuvlarni to'g'ri hal qiladi. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
