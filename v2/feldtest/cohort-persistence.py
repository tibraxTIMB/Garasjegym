"""P5: persistent, local SQLite cohort test; not production DB or medical outcomes."""
import json,sqlite3,hashlib
from pathlib import Path
out=Path("leo-p5-evidence");out.mkdir(exist_ok=True)
db=out/"cohort.sqlite"
if db.exists():db.unlink()
cohort=json.loads(Path("feldtest-20k-results/cohort.json").read_text())
c=sqlite3.connect(db)
c.execute("PRAGMA foreign_keys=ON")
c.executescript("""
CREATE TABLE client(id TEXT PRIMARY KEY, pt TEXT NOT NULL, goal TEXT NOT NULL, baseline TEXT NOT NULL);
CREATE TABLE plan(client TEXT REFERENCES client(id), week INTEGER, planned INTEGER, revision INTEGER, rationale TEXT, PRIMARY KEY(client,week));
CREATE TABLE attendance(client TEXT, week INTEGER, slot INTEGER, status TEXT CHECK(status IN ('completed','missed')), token TEXT UNIQUE, PRIMARY KEY(client,week,slot), FOREIGN KEY(client,week) REFERENCES plan(client,week));
CREATE TABLE observation(client TEXT, week INTEGER, measures TEXT, PRIMARY KEY(client,week), FOREIGN KEY(client,week) REFERENCES plan(client,week));
""")
for person in cohort:c.execute("INSERT INTO client VALUES (?,?,?,?)",(person["client"],person["pt"],person["goal"],json.dumps(person["baseline"])))
c.commit();c.close()
for week in range(1,36):
 c=sqlite3.connect(db);c.execute("PRAGMA foreign_keys=ON")
 for person in cohort:
  id=person["client"];w=person["weeks"][week-1]
  last=c.execute("SELECT planned FROM plan WHERE client=? AND week=?",(id,week-1)).fetchone()
  prev=c.execute("SELECT COUNT(*) FROM attendance WHERE client=? AND week=? AND status='completed'",(id,week-1)).fetchone()[0]
  # Plan changes are based on available earlier evidence, not future fictional observations.
  planned=w["planned"] if not last else max(2,min(w["planned"],last[0]+(1 if prev==last[0] else 0)))
  observed=min(planned,w["attended"])
  rationale="initial plan" if not last else f"prior attendance {prev}/{last[0]}; adjust conservatively"
  c.execute("INSERT INTO plan VALUES (?,?,?,?,?)",(id,week,planned,week,rationale))
  for slot in range(1,planned+1):
   token=hashlib.sha256(f"{id}/{week}/{slot}".encode()).hexdigest()
   row=(id,week,slot,"completed" if slot<=observed else "missed",token)
   c.execute("INSERT INTO attendance VALUES (?,?,?,?,?)",row)
   c.execute("INSERT OR IGNORE INTO attendance VALUES (?,?,?,?,?)",row)
  c.execute("INSERT INTO observation VALUES (?,?,?)",(id,week,json.dumps({"walk_minutes":w["walk_minutes"],"row_6min_m":w["row_6min_m"],"sit_to_stand_30s":w["sit_to_stand_30s"],"synthetic":True})))
 c.commit();c.close()
c=sqlite3.connect(db);c.execute("PRAGMA foreign_keys=ON")
assert c.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
assert c.execute("PRAGMA foreign_key_check").fetchall()==[]
assert c.execute("SELECT COUNT(*) FROM client").fetchone()[0]==50
assert c.execute("SELECT COUNT(*) FROM plan").fetchone()[0]==1750
assert c.execute("SELECT COUNT(*) FROM observation").fetchone()[0]==1750
assert c.execute("SELECT COUNT(*) FROM attendance a JOIN plan p USING(client,week) WHERE a.slot>p.planned").fetchone()[0]==0
assert c.execute("SELECT COUNT(*) FROM plan p WHERE p.planned!=(SELECT COUNT(*) FROM attendance a WHERE a.client=p.client AND a.week=p.week)").fetchone()[0]==0
summary={"clients":50,"weeks":35,"plans":1750,"observations":1750,"attendance":dict(c.execute("SELECT status,COUNT(*) FROM attendance GROUP BY status")),"reopened_each_week":True,"scope":"isolated persistent model; no app UI or live DB validation; outcomes synthetic"}
(out/"summary.json").write_text(json.dumps(summary,indent=2));print("P5",summary)
