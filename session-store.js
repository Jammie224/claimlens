const { Store } = require("express-session");

class SessionStore extends Store {
  constructor(db) {
    super();
    this.db = db;
    db.exec("CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, data TEXT, expires INTEGER)");
  }

  get(sid, done) {
    try {
      const row = this.db.prepare("SELECT data FROM sessions WHERE sid=? AND expires>?").get(sid, Date.now());
      done(null, row ? JSON.parse(row.data) : null);
    } catch (error) {
      done(error);
    }
  }

  set(sid, data, done) {
    try {
      this.db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
      this.db.prepare("INSERT OR REPLACE INTO sessions VALUES (?,?,?)")
        .run(sid, JSON.stringify(data), new Date(data.cookie.expires).getTime());
    } catch (error) {
      return done(error);
    }
    done();
  }

  destroy(sid, done) {
    try {
      this.db.prepare("DELETE FROM sessions WHERE sid=?").run(sid);
    } catch (error) {
      return done(error);
    }
    done();
  }
}

module.exports = SessionStore;
