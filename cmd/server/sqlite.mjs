// One short-lived connection per save operation. Go supplies the SQL and bound values.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const db = new DatabaseSync(process.argv[1])
db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL')
const { sql, args } = JSON.parse(readFileSync(0, 'utf8'))
if (sql === 'create') {
  const [name, state] = args
  const key = name.normalize('NFKC').toLowerCase()
  const row = db.prepare('INSERT INTO profiles(name_key,state) VALUES(?,?) ON CONFLICT DO NOTHING RETURNING id')
    .get(key, state)
  console.log(JSON.stringify(row ?? null))
} else {
  console.log(JSON.stringify(db.prepare(sql).all(...(args ?? []))))
}
db.close()
