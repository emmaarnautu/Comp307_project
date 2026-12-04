// By Paige Braney 261231409

// JavaScript for Dashboard page: Mostly asking the server for stuff and displaying it

// Get saved ticket from local storage
var ticket = localStorage.getItem("ticket");

// Set up variable for user ID (empty for now)
var userId = null;

// Get addresses for server scripts
var SESSION_URL = "php/session.php";
var TREE_URL = "php/tree.php";
var SHOP_URL = "php/shop.php";
var WEATHER_URL = "php/weather.php";

// Delete saved ticket and username and send browser to login.html
function redirectToLogin() {
    localStorage.removeItem("ticket");
    localStorage.removeItem("username");
    window.location.href = "login.html";
}

// Take the script to call, the values to send, and a callback function to run when reply arrives
function request(url, params, callback) {

    // Create a request object
    var req = new XMLHttpRequest();

    // Set up POST request to appropriate URL
    req.open("POST", url, true);

    // Tell the server what PHP format to look for to fill $_POST
    req.setRequestHeader(
        "Content-Type",
        "application/x-www-form-urlencoded"
    );

    // Run when server reply has arrived
    req.onload = function() {

        // If the ticket is bad, go to login page
        if (req.status === 401) {
            redirectToLogin();
            return;
        }

        // If the request succeeded
        if (req.status === 200) {

            // Turn reply text into JSON
            var data = JSON.parse(req.responseText);

            // If there is a problem, write it to the console and stop
            if (data.error || data.success === false) {
                console.log(data.message || data.error);
                return;
            }

            // Give reply to callback function
            callback(data);

            // If there is any other status, log it (but request fails)
        } else {
            console.log("Request failed: " + req.status);
        }
    };

    // If the request couldn't be sent (e.g. no connection), then it fails
    req.onerror = function() {
        console.log("Connection failed");
    };

    // Send caller's values
    req.send(params + "&ticket=" + encodeURIComponent(ticket));
}

// Check if the session is valid
function checkSession() {

    // If there's no ticket, the user was never logged in, so go to the login page
    if (!ticket) {
        redirectToLogin();
        return;
    }

    // Ask session.php if the ticket is valid
    request(SESSION_URL, "action=check", function(data) {

        // If it's valid, save the user ID and start loading dashboard
        if (data.valid) {
            userId = data.user_id;
            displayProfile();
            refreshDashboard();

            // Otherwise, go to login page
        } else {
            redirectToLogin();
        }
    });
}

// Remove the server folder's prefix from path (or give empty string if no path)
function relativePath(path) {
    if (!path) {
        return "";
    }
    return path.replace("/home/cs307-user/app/", "");
}

// Show username
function displayProfile() {
    var username = localStorage.getItem("username");
    if (username) {
        document.getElementById("nickname").textContent = "@" + username;
    } else {
        document.getElementById("nickname").textContent = "@User";
    }
}

// Ask tree.php for the user's tree and display it
function loadTree() {

    // Ask tree.php for the user's tree
    request(TREE_URL, "user_id=" + userId, function(data) {
        var tree = document.getElementById("tree");

        // Point the tree image tag to the tree's current stage
        tree.src = relativePath(data.treepath);

        // Get tree layers
        var treeWrap = document.getElementsByClassName("tree-layers")[0];

        // Remove old decorations
        var decorations = treeWrap.getElementsByClassName("decoration");
        while (decorations.length > 0) {
            decorations[0].remove();
        }

        // For each decoration, point it at the picture and give it decoration class so that it can be displayed
        for (var i = 0; i < data.decorations.length; i++) {
            var image = document.createElement("img");
            image.src = relativePath(data.decorations[i]);
            image.className = "decoration";
            treeWrap.appendChild(image);
        }
    });
}

// Ask shop.php for coin count and display it
function loadCoins() {
    var params = "functionName=SHOW_COINS&user_id=" + userId;
    request(SHOP_URL, params, function(data) {
        document.getElementById("coins").textContent = data.coins;
    });
}

// Ask shop.php for streak and display it
function loadStreak(callback) {
    var params = "functionName=SHOW_STREAK&user_id=" + userId;
    request(SHOP_URL, params, function(data) {
        var streak = Number(data.streak);
        document.getElementById("streak").textContent = streak;
        var flower = document.getElementById("flower-icon");

        // Show sad streak if streak is 0, happy streak otherwise
        if (streak === 0) {
            flower.src = "assets/icons/sad-streak.png";
        } else {
            flower.src = "assets/icons/happy-streak.png";
        }

        // Set consumed to 1 if a watering can was used to save the streak
        if (Number(data.consumed) === 1) {
            alert("A watering can saved your streak!");
        }
        callback();
    });
}

// Ask weather.php for today's weather and display it
function loadWeather() {
    var params = "action=get_weather";

    request(WEATHER_URL, params, function(data) {
        if (data.success) {
            displayWeather(data.weather);
        }
    });
}

// Ask weather.php for today's weather and display it, with no success check
function getSavedWeather() {
    request(WEATHER_URL, "action=get_weather", function(data) {
        displayWeather(data.weather);
    });
}

// Round temperature to whole number and show it with degrees Celsius
function displayWeather(weather) {
    document.getElementById("weather-temp").textContent = Math.round(weather.temperature) + "°C";
    var icon = document.getElementById("weather-icon");
    icon.src = "assets/weathers/" + weather.weather + ".png";
    icon.alt = weather.weather;
    icon.title = weather.weather;
}

// Ask shop.php for shop items and display them (empty shop first then build it again so buttons don't overlap)
function loadShop() {
    request(SHOP_URL, "functionName=SHOW_SHOP", function(data) {
        var shop = document.getElementById("shop");
        shop.innerHTML = "";
        for (var i = 0; i < data.elements.length; i++) {
            createShopItem(data.elements[i]);
        }
    });
}

// Create a button for shop items
function createShopItem(item) {
    var shop = document.getElementById("shop");
    var card = document.createElement("button");
    card.className = "shop-item";
    card.type = "button";
    var image = document.createElement("img");
    image.src = relativePath(item.image_path).replace("assets/", "assets/icons/").replace(".png", "-icon.png");
    if(item.image_path === "/home/cs307-user/app/assets/watering-can.png") {
        card.title = "Be proactive and stay on top of things! A bought watering can will save your streak for a day!";
    }
    

    image.className = "item-image";
    image.alt = item.item_name;
    card.appendChild(image);
    var bought = Number(item.is_bought) === 1;
    var active = Number(item.is_active) === 1;

    // If the item is not bought, add a price in the button
    if (!bought) {
        var price = document.createElement("div");
        price.className = "price";
        var coin = document.createElement("img");
        coin.src = "assets/icons/coinBlured.png";
        coin.className = "price-coin";
        coin.alt = "Coins";
        var amount = document.createElement("span");
        amount.className = "price-amount";
        amount.textContent = item.price;
        price.appendChild(coin);
        price.appendChild(amount);
        card.appendChild(price);
    }

    // If the item is active, equip it
    if (active) {
        card.classList.add("equipped");
    }

    // Clicking a button buys the items if it isn't bought already
    card.onclick = function() {
        if (!bought) {
            buyItem(item.item_id);
        } else if (Number(item.item_id) !== 4) {
            toggleItem(item.item_id);
        }
    };
    if (bought && Number(item.item_id) === 4) {
        card.disabled = true;
        card.classList.add("equipped");
    }
    shop.appendChild(card);
}

// Buy an item from the shop
function buyItem(itemId) {
    var params = "functionName=BUY" +
        "&item_id=" + encodeURIComponent(itemId);

    request(SHOP_URL, params, function(data) {
        if (Number(data.status) === 1) {
            loadCoins();
            loadShop();
            loadTree();
        } else {
            alert(data.message || "Purchase failed");
        }
    });
}

// For toggling shop items (turning them on and off)
function toggleItem(itemId) {
    var params = "functionName=TOGGLE" +
        "&item_id=" + encodeURIComponent(itemId);

    request(SHOP_URL, params, function(data) {
        if (Number(data.status) === 1) {
            loadTree();
            loadShop();
        } else {
            alert(data.message || "Could not toggle item");
        }
    });
}

// Set up for navigation, each click of a nav button hides every page and shows the one in the button
function setupNavigation() {
    var buttons = document.getElementsByClassName("nav-btn");
    for (var i = 0; i < buttons.length; i++) {
        buttons[i].onclick = function() {
            var pages = document.getElementsByClassName("page");
            for (var j = 0; j < pages.length; j++) {
                pages[j].classList.remove("active");
            }
            for (var j = 0; j < buttons.length; j++) {
                buttons[j].classList.remove("active");
            }
            this.classList.add("active");
            var pageId = "page-" + this.dataset.page;
            document.getElementById(pageId).classList.add("active");
        };
    }
}

// Start the weather and streak, then load the tree, coins and shop once the streak is back
function refreshDashboard() {
    loadWeather();
    loadStreak(function() {
        loadTree();
        loadCoins();
        loadShop();
    });
}

// Once the page and images have finished loading, run the page
window.onload = function() {
    setupNavigation();
    checkSession();
};
