# backup.sh va restore.sh uchun umumiy funksiyalar (alohida ishga tushirilmaydi).

# .env dan bitta qiymat: read_env <fayl> <kalit>.
# `source` qilinmaydi: manzil ichidagi `&` buyruq sifatida ishlab ketardi.
read_env() {
  local line value
  line="$(grep -E "^$2=" "$1" | tail -n 1 || true)"
  value="${line#*=}"
  value="${value%$'\r'}"
  if [[ "$value" == \"*\" || "$value" == \'*\' ]]; then value="${value:1:${#value}-2}"; fi
  printf '%s' "$value"
}

# Manzildan baza nomini olib tashlaydi (mongodump/mongorestore uni --db deb oladi va --nsInclude bilan
# to'qnashadi). Nom auth bazasi vazifasini ham bajargani uchun u authSource bo'lib qoladi:
#   mongodb://u:p@h:27017/crm?replicaSet=rs0  →  mongodb://u:p@h:27017/?authSource=crm&replicaSet=rs0
uri_without_db() {
  local uri="$1" scheme rest hosts path="" query=""
  scheme="${uri%%://*}"
  rest="${uri#*://}"
  if [[ "$rest" == *\?* ]]; then
    query="${rest#*\?}"
    rest="${rest%%\?*}"
  fi
  hosts="${rest%%/*}"
  if [[ "$rest" == */* ]]; then path="${rest#*/}"; fi
  if [[ -n "$path" && "&$query" != *"&authSource="* ]]; then
    query="authSource=$path${query:+&$query}"
  fi
  printf '%s://%s/%s' "$scheme" "$hosts" "${query:+?$query}"
}

# mongo vositalari uchun vaqtinchalik YAML (manzil buyruq qatoriga, ya'ni `ps` ga chiqmaydi).
# Bitta qo'shtirnoq ichida: ' → ''.
write_mongo_config() {
  printf "uri: '%s'\n" "${2//\'/\'\'}" > "$1"
}
