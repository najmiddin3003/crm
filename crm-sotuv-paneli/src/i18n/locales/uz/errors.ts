/** Service layer xato kodlari (`AppErrorCode`) uchun foydalanuvchiga ko‘rinadigan matnlar. */
export const errors = {
  unauthorized: "Tizimga qaytadan kiring",
  forbidden: "Bu amal uchun ruxsatingiz yo‘q",
  not_found: "Ma’lumot topilmadi",
  validation: "Kiritilgan ma’lumotlarda xato bor",
  conflict: "Bu amalni hozir bajarib bo‘lmaydi — ma’lumot allaqachon o‘zgargan yoki mavjud",
  too_many_requests: "Urinishlar juda ko‘p. Birozdan keyin qayta urinib ko‘ring",
  unavailable: "Xizmat vaqtincha javob bermayapti. Birozdan keyin qayta urinib ko‘ring",
  network: "Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring",
  unknown: "Kutilmagan xatolik yuz berdi",
} as const
