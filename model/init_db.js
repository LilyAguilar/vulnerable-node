var config = require("../config");
var dummy = require("../dummy");
var pgp = require('pg-promise')();
var log4js = require("log4js");
var logger = log4js.getLogger('vnode');

/*
    THIS FILE CREATES AND POPULATE THE DATABASE
 */

async function init_db() {
    var db = pgp(config.db.connectionString);
    try {
        await db.none('CREATE TABLE IF NOT EXISTS users(name VARCHAR(100) PRIMARY KEY, password VARCHAR(50));');
        logger.info("Table users verified/created");

        var users = dummy.users;
        for (var i = 0; i < users.length; i++) {
            var u = users[i];
            await db.none('INSERT INTO users(name, password) values($1, $2) ON CONFLICT DO NOTHING', [u.username, u.password]);
        }

        await db.none('CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name VARCHAR(100) not null, description TEXT not null, price INTEGER, image VARCHAR(500))');
        logger.info("Table products verified/created");

        var products = dummy.products;
        for (var i = 0; i < products.length; i++) {
            var p = products[i];
            await db.none('INSERT INTO products(id, name, description, price, image) values($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING', [i, p.name, p.description, p.price, p.image]);
        }

        await db.none('CREATE TABLE IF NOT EXISTS purchases(id SERIAL PRIMARY KEY, product_id INTEGER not null, product_name VARCHAR(100) not null, user_name VARCHAR(100), mail VARCHAR(100) not null, address VARCHAR(100) not null, phone VARCHAR(40) not null, ship_date VARCHAR(100) not null, price INTEGER not null)');
        logger.info("Table purchases verified/created");

        console.log("Database created and populated");
    } catch (err) {
        logger.error("Error during init_db: " + err);
    }
}

module.exports = init_db;