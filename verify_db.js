var config = {
    db: {
        connectionString: "postgres://postgres:postgres@postgres_db:5432/vulnerablenode"
    }
};
var pgp = require('pg-promise')();

console.log("Checking database content...");

var db = pgp(config.db.connectionString);

db.any("SELECT count(*) FROM users")
    .then(data => {
        console.log("Users count:", data[0].count);
        return db.any("SELECT count(*) FROM products");
    })
    .then(data => {
        console.log("Products count:", data[0].count);
        process.exit(0);
    })
    .catch(error => {
        console.log("ERROR querying database:", error.message || error);
        process.exit(1);
    });
