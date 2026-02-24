var pgp = require('pg-promise')();
var connectionString = "postgres://postgres:postgres@postgres_db/vulnerablenode";
console.log("Attempting connection to: " + connectionString);

var db = pgp(connectionString);

db.connect()
    .then(obj => {
        console.log("Successfully connected to database!");
        obj.done(); // success, release the connection;
        process.exit(0);
    })
    .catch(error => {
        console.log("ERROR connecting to database:", error.message || error);
        process.exit(1);
    });

// Set a short timeout
setTimeout(function () {
    console.log("Connection timed out after 5 seconds.");
    process.exit(1);
}, 5000);
