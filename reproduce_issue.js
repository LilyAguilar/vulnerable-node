var config = {
    db: {
        connectionString: "postgres://postgres:postgres@[::1]/vulnerablenode"
    }
};
var pgp = require('pg-promise')();

console.log("Current config:", config);
console.log("Attempting to connect to database...");

var db = pgp(config.db.connectionString);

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

// Set a timeout to assume hang
setTimeout(function () {
    console.log("Connection timed out (hung) after 5 seconds.");
    process.exit(1);
}, 5000);
