module.exports = function history(db) {
  function transaction(work) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function record(user, id, action, details) {
    db.prepare("INSERT INTO audit.history(username,claim_id,action,details) VALUES (?,?,?,?)")
      .run(user.username, id, action, details);
  }
  return {transaction, record};
};
