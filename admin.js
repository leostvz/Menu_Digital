
// =========================================
// MENÚ DIGITAL - PANEL DE ADMINISTRACIÓN
// =========================================

const SUPABASE_URL = "https://bmmjkwuolwhrbmnsncws.supabase.co";
const SUPABASE_KEY = "sb_publishable_MH-iXcjRXDMPrdxz4N0mBw_OteOKx7w";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");

let currentUser = null;
let userRestaurants = [];
let currentRestaurantIndex = 0;
let currentCategories = [];

// =========================================
// UTILIDADES
// =========================================

function showError(message) {
    loginError.textContent = message;
    loginError.hidden = false;
}

function hideError() {
    loginError.textContent = "";
    loginError.hidden = true;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function safeImageURL(url) {
    if (!url) return "https://placehold.co/600x450/f0ede5/243b2e?text=Sin+imagen";

    try {
        const parsed = new URL(url);

        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            return parsed.href;
        }
    } catch (error) {
        console.warn("URL de imagen inválida:", url);
    }

    return "https://placehold.co/600x450/f0ede5/243b2e?text=Sin+imagen";
}

function formatPrice(price) {
    return new Intl.NumberFormat("es-UY", {
        style: "currency",
        currency: "UYU",
        maximumFractionDigits: 0
    }).format(Number(price) || 0);
}

// =========================================
// OBTENER RESTAURANTES
// =========================================

async function getUserRestaurants(userId) {

    const { data, error } = await supabaseClient
        .from("restaurant_members")
        .select(`
            restaurant_id,
            role,
          restaurants (
    name,
    slug,
    description,
    logo_path,
    cover_image_path,
    primary_color,
    secondary_color,
    font_family
)
        `)
        .eq("user_id", userId);

    if (error) throw error;

    if (!data || data.length === 0) {
        throw new Error("Tu usuario no tiene restaurantes asignados.");
    }

    return data;
}

// =========================================
// MOSTRAR DASHBOARD
// =========================================

function renderDashboard() {
document.querySelector(".login-heading")?.remove();
    const restaurantOptions = userRestaurants.map((item, index) => `
        <option value="${index}">
            ${escapeHTML(item.restaurants.name)}
        </option>
    `).join("");

    loginForm.innerHTML = `
        <div class="dashboard">

            <div class="dashboard-header">
                <div>
                    <h2>Panel de administración</h2>
                    <p>Seleccioná el restaurante que querés administrar.</p>
                </div>

                <button type="button" id="logout-button">
                    Cerrar sesión
                </button>
            </div>

            <div class="restaurant-selector">
                <label for="restaurant-select">Mis restaurantes</label>
                <select id="restaurant-select">
                    ${restaurantOptions}
                </select>
            </div>

            <div id="restaurant-dashboard"></div>

        </div>
    `;

    document.getElementById("restaurant-select")
        .addEventListener("change", function() {
            currentRestaurantIndex = Number(this.value);
            loadRestaurantDashboard(currentRestaurantIndex);
        });

    document.getElementById("logout-button")
        .addEventListener("click", logout);

    loadRestaurantDashboard(0);
}

// =========================================
// CARGAR RESTAURANTE
// =========================================

async function loadRestaurantDashboard(index) {

    const container = document.getElementById("restaurant-dashboard");
    const membership = userRestaurants[index];

    if (!membership) return;

    const restaurant = membership.restaurants;

    container.innerHTML = "<p>Cargando información...</p>";

    document.documentElement.style.setProperty(
        "--admin-primary",
        restaurant.primary_color || "#243b2e"
    );

    document.documentElement.style.setProperty(
        "--admin-accent",
        restaurant.secondary_color || "#c87950"
    );

    try {

        const { count: productsCount, error: productsCountError } =
            await supabaseClient
                .from("products")
                .select("*", { count: "exact", head: true })
                .eq("restaurant_id", membership.restaurant_id);

        if (productsCountError) throw productsCountError;

        const { count: categoriesCount, error: categoriesCountError } =
            await supabaseClient
                .from("categories")
                .select("*", { count: "exact", head: true })
                .eq("restaurant_id", membership.restaurant_id);

        if (categoriesCountError) throw categoriesCountError;

        container.innerHTML = `
            <div class="restaurant-welcome">
                <h3>${escapeHTML(restaurant.name)}</h3>
                <p>Tu rol: ${escapeHTML(membership.role)}</p>
                <p>Dirección pública del menú:</p>
                <a href="/?r=${encodeURIComponent(restaurant.slug)}"
                   target="_blank" rel="noopener">
                    Ver menú
                </a>
            </div>

            <div class="dashboard-stats">
                <div class="stat-card">
                    <span>Productos</span>
                    <strong>${productsCount ?? 0}</strong>
                </div>

                <div class="stat-card">
                    <span>Categorías</span>
                    <strong>${categoriesCount ?? 0}</strong>
                </div>
                       </div>
                       
            <section class="customization-section">

                <div class="section-heading">
                    <div>
                        <h3>Personalización del restaurante</h3>
                        <p>Configurá la identidad visual de tu menú digital.</p>
                    </div>

                    <button type="button" id="edit-customization-button">
                        Personalizar menú
                    </button>
                </div>

                <div id="customization-form-container"></div>

            </section>
            <section class="categories-section">

                <div class="section-heading">
                    <div>
                        <h3>Categorías</h3>
                        <p>Organizá los productos de tu restaurante.</p>
                    </div>

                    <button type="button" id="add-category-button">
                        + Agregar categoría
                    </button>
                </div>

                <div id="category-form-container"></div>

                <div id="categories-list" class="categories-list">
                    <p>Cargando categorías...</p>
                </div>

            </section>

            <section class="products-section">

                <div class="section-heading">
                    <div>
                        <h3>Productos</h3>
                        <p>Administrá los productos de tu restaurante.</p>
                    </div>

                    <button type="button" id="add-product-button">
                        + Agregar producto
                    </button>
                </div>

                <div id="product-form-container"></div>

                <div id="products-list" class="products-grid">
                    <p>Cargando productos...</p>
                </div>

            </section>
        `;

                document.getElementById("add-product-button")
            .addEventListener("click", () => openProductForm());

        document.getElementById("add-category-button")
    .addEventListener("click", () => openCategoryForm());
        document.getElementById("edit-customization-button")
            .addEventListener("click", () => openCustomizationForm());
        
await loadCategories(membership.restaurant_id);

await loadProducts(membership.restaurant_id);

    } catch (error) {

        console.error("Error al cargar el restaurante:", error);

        container.innerHTML = `
            <p class="login-error">
                No pudimos cargar los datos del restaurante.
            </p>
        `;
    }
}

// =========================================
// CARGAR CATEGORÍAS Y PRODUCTOS
// =========================================

async function loadProducts(restaurantId) {

    const productsContainer = document.getElementById("products-list");

    const { data: categories, error: categoriesError } =
        await supabaseClient
            .from("categories")
            .select("id, name, is_active, sort_order")
            .eq("restaurant_id", restaurantId)
            .order("sort_order", { ascending: true });

    if (categoriesError) throw categoriesError;

    currentCategories = categories || [];

    const categoryNames = new Map(
        currentCategories.map(category => [
            category.id,
            category.name
        ])
    );

    const { data: products, error: productsError } =
        await supabaseClient
            .from("products")
            .select(`
                id,
                category_id,
                name,
                description,
                price,
                image_path,
                is_available,
                is_published,
                sort_order
            `)
            .eq("restaurant_id", restaurantId)
            .order("sort_order", { ascending: true });

    if (productsError) throw productsError;

    if (!products || products.length === 0) {
        productsContainer.innerHTML = `
            <div class="empty-products">
                <h4>Todavía no hay productos</h4>
                <p>Cuando agregues productos, aparecerán aquí.</p>
            </div>
        `;
        return;
    }

    productsContainer.innerHTML = products.map(product => {

        const imageURL = safeImageURL(product.image_path);

        const categoryName =
            categoryNames.get(product.category_id) || "Sin categoría";

        return `
            <article class="product-card">

                <div class="product-image">
                    <img
                        src="${escapeHTML(imageURL)}"
                        alt="${escapeHTML(product.name)}"
                        loading="lazy"
                        onerror="this.onerror=null;this.src='https://placehold.co/600x450/f0ede5/243b2e?text=Sin+imagen';"
                    >
                </div>

                <div class="product-card-content">

                    <div class="product-category">
                        ${escapeHTML(categoryName)}
                    </div>

                    <h4>${escapeHTML(product.name)}</h4>

                    <p class="product-description">
                        ${escapeHTML(product.description || "Sin descripción")}
                    </p>

                    <div class="product-price">
                        ${formatPrice(product.price)}
                    </div>

                    <div class="product-status">
                        <span class="${product.is_available ? "status-available" : "status-unavailable"}">
                            ${product.is_available ? "Disponible" : "Agotado"}
                        </span>

                        <span class="${product.is_published ? "status-published" : "status-unpublished"}">
                            ${product.is_published ? "Publicado" : "No publicado"}
                        </span>
                    </div>

                    <div class="product-actions">

                        <button
                            type="button"
                            class="edit-product-button"
                            data-product-id="${escapeHTML(product.id)}">
                            Editar
                        </button>

                        <button
                            type="button"
                            class="delete-product-button"
                            data-product-id="${escapeHTML(product.id)}"
                            data-product-name="${escapeHTML(product.name)}">
                            Eliminar
                        </button>

                    </div>

                </div>

            </article>
        `;

    }).join("");

   productsContainer
    .querySelectorAll(".edit-product-button")
    .forEach(button => {
        button.addEventListener("click", () => {
            openProductForm(button.dataset.productId);
        });
    });

    productsContainer
        .querySelectorAll(".delete-product-button")
        .forEach(button => {
            button.addEventListener("click", () => {
                deleteProduct(
                    button.dataset.productId,
                    button.dataset.productName
                );
            });
        });
}

// =========================================
// GESTIÓN DE CATEGORÍAS
// =========================================

async function loadCategories(restaurantId) {

    const container = document.getElementById("categories-list");
    if (!container) return;

    const { data: categories, error } = await supabaseClient
        .from("categories")
        .select("id, name, is_active, sort_order")
        .eq("restaurant_id", restaurantId)
        .order("sort_order", { ascending: true });

    if (error) {
        console.error("Error al cargar categorías:", error);
        container.innerHTML = "<p>No pudimos cargar las categorías.</p>";
        return;
    }

    currentCategories = categories || [];

    const { data: products, error: productsError } = await supabaseClient
        .from("products")
        .select("category_id")
        .eq("restaurant_id", restaurantId);

    if (productsError) throw productsError;

    const productCounts = {};

    (products || []).forEach(product => {
        productCounts[product.category_id] =
            (productCounts[product.category_id] || 0) + 1;
    });

    if (!currentCategories.length) {
        container.innerHTML = "<p>Todavía no hay categorías.</p>";
        return;
    }

    container.innerHTML = currentCategories.map(category => `
        <article class="category-card">

            <div class="category-card-info">
                <h4>${escapeHTML(category.name)}</h4>

                <p>
                    ${productCounts[category.id] || 0} productos
                    · ${category.is_active ? "Activa" : "Inactiva"}
                </p>
            </div>

            <div class="category-card-actions">

    <button
        type="button"
        class="move-category-up-button"
        data-category-id="${escapeHTML(category.id)}"
        ${currentCategories.indexOf(category) === 0 ? "disabled" : ""}>
        ↑
    </button>

    <button
        type="button"
        class="move-category-down-button"
        data-category-id="${escapeHTML(category.id)}"
        ${currentCategories.indexOf(category) === currentCategories.length - 1 ? "disabled" : ""}>
        ↓
    </button>

    <button
        type="button"
        class="edit-category-button"
        data-category-id="${escapeHTML(category.id)}">
        Editar
    </button>

    <button
        type="button"
        class="toggle-category-button"
        data-category-id="${escapeHTML(category.id)}"
        data-active="${category.is_active}">
        ${category.is_active ? "Desactivar" : "Activar"}
    </button>

<button
    type="button"
    class="delete-category-button"
    data-category-id="${escapeHTML(category.id)}"
    ${productCounts[category.id] > 0 ? "disabled" : ""}>
    Eliminar
</button>

</div>

        </article>
    `).join("");

    container.querySelectorAll(".edit-category-button")
        .forEach(button => {
            button.addEventListener("click", () => {
                openCategoryForm(button.dataset.categoryId);
            });
        });

    container.querySelectorAll(".toggle-category-button")
        .forEach(button => {
            button.addEventListener("click", () => {
                toggleCategory(
                    button.dataset.categoryId,
                    button.dataset.active === "true"
                );
            });
        });
    container.querySelectorAll(".move-category-up-button")
    .forEach(button => {
        button.addEventListener("click", () => {
            moveCategory(button.dataset.categoryId, -1);
        });
    });

container.querySelectorAll(".move-category-down-button")
    .forEach(button => {
        button.addEventListener("click", () => {
            moveCategory(button.dataset.categoryId, 1);
        });
    });

    container.querySelectorAll(".delete-category-button")
    .forEach(button => {
        button.addEventListener("click", () => {
            deleteCategory(button.dataset.categoryId);
        });
    });
}


// =========================================
// FORMULARIO DE CATEGORÍA
// =========================================

function openCategoryForm(categoryId = null) {

    const container = document.getElementById("category-form-container");

    const category = categoryId
        ? currentCategories.find(item => item.id === categoryId)
        : null;

    if (categoryId && !category) return;

    container.innerHTML = `
        <div class="category-form">

            <div class="product-form-header">
                <h3>${category ? "Editar categoría" : "Nueva categoría"}</h3>

                <button type="button" id="cancel-category-form">
                    Cancelar
                </button>
            </div>

            <div class="form-group">
                <label for="category-name">Nombre de la categoría *</label>

                <input
                    type="text"
                    id="category-name"
                    maxlength="100"
                    required
                    value="${escapeHTML(category?.name || "")}"
                    placeholder="Ej. Entradas">
            </div>

            <div id="category-form-error" class="login-error" hidden></div>

            <button type="button" id="save-category-button">
                ${category ? "Guardar cambios" : "Crear categoría"}
            </button>

        </div>
    `;

    container.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    document.getElementById("cancel-category-form")
        .addEventListener("click", () => {
            container.innerHTML = "";
        });

    document.getElementById("save-category-button")
        .addEventListener("click", async () => {

            const name = document.getElementById("category-name").value.trim();
            const errorBox = document.getElementById("category-form-error");
            const saveButton = document.getElementById("save-category-button");

            errorBox.hidden = true;

            if (!name) {
                errorBox.textContent = "Ingresá el nombre de la categoría.";
                errorBox.hidden = false;
                return;
            }

            const membership = userRestaurants[currentRestaurantIndex];

            const categoryData = {
                name: name
            };

            saveButton.disabled = true;
            saveButton.textContent = "Guardando...";

            try {

                let error;

                if (category) {

                    ({ error } = await supabaseClient
                        .from("categories")
                        .update(categoryData)
                        .eq("id", category.id)
                        .eq("restaurant_id", membership.restaurant_id));

                } else {

                    const nextOrder = currentCategories.length
                        ? Math.max(...currentCategories.map(item =>
                            Number(item.sort_order) || 0
                        )) + 1
                        : 1;

                    categoryData.restaurant_id = membership.restaurant_id;
                    categoryData.sort_order = nextOrder;
                    categoryData.is_active = true;

                    ({ error } = await supabaseClient
                        .from("categories")
                        .insert(categoryData));
                }

                if (error) throw error;

                container.innerHTML = "";

                await loadRestaurantDashboard(currentRestaurantIndex);

                alert(category
                    ? "Categoría actualizada correctamente."
                    : "Categoría creada correctamente."
                );

            } catch (error) {

                console.error("Error al guardar categoría:", error);

                errorBox.textContent =
                    error.message || "No pudimos guardar la categoría.";

                errorBox.hidden = false;

                saveButton.disabled = false;
                saveButton.textContent = category
                    ? "Guardar cambios"
                    : "Crear categoría";
            }
        });
}

// =========================================
// EDITOR DE IMÁGENES DE MARCA
// =========================================

function setupBrandingImageEditor(config) {

    const fileInput = document.getElementById(config.fileInput);
    const editor = document.getElementById(config.editor);
    const canvas = document.getElementById(config.canvas);
    const zoomInput = document.getElementById(config.zoom);
    const resetButton = document.getElementById(config.reset);
    const status = document.getElementById(config.status);
    const preview = document.getElementById(config.preview);

    const ctx = canvas.getContext("2d");

    let image = null;
    let scale = 1;
    let baseScale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let dragging = false;
    let previewObjectURL = null;
    let previewTimer = null;
    let startX = 0;
    let startY = 0;
    let startOffsetX = 0;
    let startOffsetY = 0;

    function clampPosition() {

        const width = image.width * scale;
        const height = image.height * scale;

        offsetX = Math.min(0, Math.max(canvas.width - width, offsetX));
        offsetY = Math.min(0, Math.max(canvas.height - height, offsetY));
    }

    function draw() {

        if (!image) return;

        clampPosition();

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.drawImage(
            image,
            offsetX,
            offsetY,
            image.width * scale,
            image.height * scale
        );
        clearTimeout(previewTimer);

previewTimer = setTimeout(() => {
    updatePreview();
}, 200);
    }

   async function updatePreview() {

    if (!image) return;

    const outputCanvas = document.createElement("canvas");

    outputCanvas.width = config.outputWidth;
    outputCanvas.height = config.outputHeight;

    const outputContext = outputCanvas.getContext("2d");

    outputContext.drawImage(
        canvas,
        0,
        0,
        config.outputWidth,
        config.outputHeight
    );

    const blob = await new Promise(resolve => {
        outputCanvas.toBlob(resolve, "image/webp", 0.82);
    });

    if (!blob) {
        status.textContent = "No pudimos generar la vista previa.";
        return;
    }

    if (previewObjectURL) {
        URL.revokeObjectURL(previewObjectURL);
    }

    previewObjectURL = URL.createObjectURL(blob);

    preview.src = previewObjectURL;
    preview.hidden = false;

    const sizeKB = (blob.size / 1024).toFixed(1);

    status.textContent =
        `Vista previa optimizada: ${sizeKB} KB · ${config.outputWidth} × ${config.outputHeight} px · WebP`;
}
    
    function resetCrop() {

        if (!image) return;

        scale = baseScale;
        offsetX = (canvas.width - image.width * scale) / 2;
        offsetY = (canvas.height - image.height * scale) / 2;

        zoomInput.value = 1;

        draw();
    }

    fileInput.addEventListener("change", () => {

        const file = fileInput.files[0];

        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            status.textContent = "Seleccioná una imagen JPG, PNG o WebP.";
            fileInput.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {

            const newImage = new Image();

            newImage.onload = () => {

                image = newImage;

                baseScale = Math.max(
                    canvas.width / image.width,
                    canvas.height / image.height
                );

                editor.hidden = false;

                resetCrop();

                status.textContent = "Ajustá el encuadre de la imagen.";
            };

            newImage.onerror = () => {
                status.textContent = "No pudimos procesar esta imagen.";
            };

            newImage.src = reader.result;
        };

        reader.readAsDataURL(file);
    });

    zoomInput.addEventListener("input", () => {

        if (!image) return;

        const previousScale = scale;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;

        scale = baseScale * Number(zoomInput.value);

        offsetX = centerX - (centerX - offsetX) * (scale / previousScale);
        offsetY = centerY - (centerY - offsetY) * (scale / previousScale);

        draw();
    });

    resetButton.addEventListener("click", resetCrop);

    canvas.addEventListener("pointerdown", event => {

        if (!image) return;

        dragging = true;

        startX = event.clientX;
        startY = event.clientY;

        startOffsetX = offsetX;
        startOffsetY = offsetY;

        canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener("pointermove", event => {

        if (!dragging) return;

        const rect = canvas.getBoundingClientRect();

        const factorX = canvas.width / rect.width;
        const factorY = canvas.height / rect.height;

        offsetX = startOffsetX + (event.clientX - startX) * factorX;
        offsetY = startOffsetY + (event.clientY - startY) * factorY;

        draw();
    });

    canvas.addEventListener("pointerup", () => {
        dragging = false;
    });

    canvas.addEventListener("pointercancel", () => {
        dragging = false;
    });

    return {

       hasImage: () => Boolean(image),

        hasNewImage: () => Boolean(image && fileInput.files.length),

        createBlob: async () => {

    if (!image) return null;

    const outputCanvas = document.createElement("canvas");

    outputCanvas.width = config.outputWidth;
    outputCanvas.height = config.outputHeight;

    const outputContext = outputCanvas.getContext("2d");

    outputContext.drawImage(
        canvas,
        0,
        0,
        config.outputWidth,
        config.outputHeight
    );

    return await new Promise(resolve => {
        outputCanvas.toBlob(resolve, "image/webp", 0.82);
    });
},

        setPreview: url => {
            preview.src = url;
            preview.hidden = false;
        }
    };
}

// =========================================
// SUBIR IMÁGENES DE IDENTIDAD VISUAL
// =========================================

async function uploadBrandingImage(editor, restaurantId, imageType) {

    const blob = await editor.createBlob();

    if (!blob) {
        throw new Error(
            `No se pudo procesar la imagen de ${imageType}.`
        );
    }

    if (blob.size > 2 * 1024 * 1024) {
        throw new Error(
            `La imagen de ${imageType} supera el límite de 2 MB.`
        );
    }

    const fileName =
        `${imageType}-${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;

    const storagePath =
        `${restaurantId}/branding/${fileName}`;

    const { error } = await supabaseClient
        .storage
        .from("product-images")
        .upload(storagePath, blob, {
            contentType: "image/webp",
            cacheControl: "31536000",
            upsert: false
        });

    if (error) throw error;

    const { data } = supabaseClient
        .storage
        .from("product-images")
        .getPublicUrl(storagePath);

    return {
        path: storagePath,
        url: data.publicUrl
    };
}

function openCustomizationForm() {

    const container = document.getElementById("customization-form-container");
    const membership = userRestaurants[currentRestaurantIndex];
    const restaurant = membership.restaurants;

    if (!["owner", "manager"].includes(membership.role)) {
        alert("No tenés permisos para modificar la identidad del restaurante.");
        return;
    }

    container.innerHTML = `
        <div class="category-form">

            <div class="product-form-header">
                <h3>Identidad visual</h3>
                <button type="button" id="cancel-customization-form">
                    Cancelar
                </button>
            </div>

            <div class="form-group">
                <label for="custom-restaurant-name">Nombre del restaurante *</label>
                <input
                    type="text"
                    id="custom-restaurant-name"
                    maxlength="150"
                    value="${escapeHTML(restaurant.name || "")}"
                    required>
            </div>

            <div class="form-group">
                <label for="custom-restaurant-description">Descripción</label>
                <textarea
                    id="custom-restaurant-description"
                    maxlength="500"
                    rows="3">${escapeHTML(restaurant.description || "")}</textarea>
            </div>

            <div class="form-group">
                <label for="custom-primary-color">Color principal</label>
                <input
                    type="color"
                    id="custom-primary-color"
                    value="${restaurant.primary_color || "#243b2e"}">
            </div>

            <div class="form-group">
                <label for="custom-secondary-color">Color secundario</label>
                <input
                    type="color"
                    id="custom-secondary-color"
                    value="${restaurant.secondary_color || "#c87950"}">
            </div>

            <div class="form-group">
                <label for="custom-font-family">Tipografía</label>
                <select id="custom-font-family">
                    <option value="system" ${restaurant.font_family === "system" ? "selected" : ""}>Sistema</option>
                    <option value="inter" ${restaurant.font_family === "inter" ? "selected" : ""}>Inter</option>
                    <option value="poppins" ${restaurant.font_family === "poppins" ? "selected" : ""}>Poppins</option>
                    <option value="lato" ${restaurant.font_family === "lato" ? "selected" : ""}>Lato</option>
                    <option value="playfair" ${restaurant.font_family === "playfair" ? "selected" : ""}>Playfair Display</option>
                </select>
            </div>

            
            </div>

            <!-- LOGO DEL RESTAURANTE -->
            <div class="form-group branding-image-group">

                <label for="custom-logo-file">Logo del restaurante</label>

                <input
                    type="file"
                    id="custom-logo-file"
                    accept="image/jpeg,image/png,image/webp">

                <p class="form-help">
                    Formatos JPG, PNG o WebP. Recorte cuadrado 1:1.
                </p>

                <div class="branding-preview logo-preview">
                    <img
                        id="custom-logo-preview"
                        src="${restaurant.logo_path ? escapeHTML(safeImageURL(restaurant.logo_path)) : ""}"
                        alt="Vista previa del logo"
                        ${restaurant.logo_path ? "" : "hidden"}>
                </div>

                <div id="logo-image-editor" class="image-editor" hidden>
                    <h4>Ajustar logo</h4>

                    <div class="image-crop-container">
                        <canvas id="logo-crop-canvas" width="400" height="400"></canvas>
                    </div>

                    <div class="image-editor-controls">
                        <label for="logo-image-zoom">Ampliar o reducir</label>
                        <input type="range" id="logo-image-zoom" min="1" max="3" step="0.01" value="1">

                        <button type="button" id="reset-logo-crop">
                            Restablecer encuadre
                        </button>
                    </div>

                    <div class="image-optimization-info">
                        <p id="logo-editor-status">Ajustá el logo para continuar.</p>
                    </div>
                </div>

            </div>

            <!-- PORTADA DEL RESTAURANTE -->
            <div class="form-group branding-image-group">

                <label for="custom-cover-file">Imagen de portada</label>

                <input
                    type="file"
                    id="custom-cover-file"
                    accept="image/jpeg,image/png,image/webp">

                <p class="form-help">
                    Formatos JPG, PNG o WebP. Recorte horizontal 16:9.
                </p>

                <div class="branding-preview cover-preview">
                    <img
                        id="custom-cover-preview"
                        src="${restaurant.cover_image_path ? escapeHTML(safeImageURL(restaurant.cover_image_path)) : ""}"
                        alt="Vista previa de portada"
                        ${restaurant.cover_image_path ? "" : "hidden"}>
                </div>

                <div id="cover-image-editor" class="image-editor" hidden>
                    <h4>Ajustar portada</h4>

                    <div class="image-crop-container cover-crop-container">
                        <canvas id="cover-crop-canvas" width="640" height="360"></canvas>
                    </div>

                    <div class="image-editor-controls">
                        <label for="cover-image-zoom">Ampliar o reducir</label>
                        <input type="range" id="cover-image-zoom" min="1" max="3" step="0.01" value="1">

                        <button type="button" id="reset-cover-crop">
                            Restablecer encuadre
                        </button>
                    </div>

                    <div class="image-optimization-info">
                        <p id="cover-editor-status">Ajustá la portada para continuar.</p>
                    </div>
                </div>

            </div>

            <div id="customization-form-error" class="login-error" hidden></div>


            <button type="button" id="save-customization-button">
                Guardar personalización
            </button>

        </div>
    `;

    // Inicializar editor del logo
    const logoEditor = setupBrandingImageEditor({
        fileInput: "custom-logo-file",
        editor: "logo-image-editor",
        canvas: "logo-crop-canvas",
        zoom: "logo-image-zoom",
        reset: "reset-logo-crop",
        status: "logo-editor-status",
        preview: "custom-logo-preview",
        outputWidth: 1200,
        outputHeight: 1200,
    });

    // Inicializar editor de portada
    const coverEditor = setupBrandingImageEditor({
        fileInput: "custom-cover-file",
        editor: "cover-image-editor",
        canvas: "cover-crop-canvas",
        zoom: "cover-image-zoom",
        reset: "reset-cover-crop",
        status: "cover-editor-status",
        preview: "custom-cover-preview",
        outputWidth: 1600,
        outputHeight: 900,
    });

    container.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    document.getElementById("cancel-customization-form")
        .addEventListener("click", () => {
            container.innerHTML = "";
        });

    document.getElementById("save-customization-button")
        .addEventListener("click", async () => {

            const name = document.getElementById("custom-restaurant-name").value.trim();
            const description = document.getElementById("custom-restaurant-description").value.trim();
            const primaryColor = document.getElementById("custom-primary-color").value;
            const secondaryColor = document.getElementById("custom-secondary-color").value;
            const fontFamily = document.getElementById("custom-font-family").value;

            const errorBox = document.getElementById("customization-form-error");
            const saveButton = document.getElementById("save-customization-button");

            errorBox.hidden = true;

            if (!name) {
                errorBox.textContent = "Ingresá el nombre del restaurante.";
                errorBox.hidden = false;
                return;
            }

            const validFonts = ["system", "inter", "poppins", "lato", "playfair"];

            if (!validFonts.includes(fontFamily)) {
                errorBox.textContent = "Seleccioná una tipografía válida.";
                errorBox.hidden = false;
                return;
            }

            saveButton.disabled = true;
            saveButton.textContent = "Guardando...";

            const uploadedBrandingPaths = [];

           try {

    let logoPath = restaurant.logo_path || null;
    let coverPath = restaurant.cover_image_path || null;

    // SUBIR LOGO NUEVO
    if (logoEditor.hasNewImage()) {

        const uploadedLogo = await uploadBrandingImage(
            logoEditor,
            membership.restaurant_id,
            "logo"
        );

        uploadedBrandingPaths.push(uploadedLogo.path);
        logoPath = uploadedLogo.url;
    }

    // SUBIR PORTADA NUEVA
   if (coverEditor.hasNewImage()) {

        const uploadedCover = await uploadBrandingImage(
            coverEditor,
            membership.restaurant_id,
            "cover"
        );

        uploadedBrandingPaths.push(uploadedCover.path);
        coverPath = uploadedCover.url;
    }

    const { error } = await supabaseClient
                .from("restaurants")
                   .update({
                    name,
                    description,
                    primary_color: primaryColor,
                    secondary_color: secondaryColor,
                    font_family: fontFamily,
                    logo_path: logoPath,
                    cover_image_path: coverPath
                })
                    .eq("id", membership.restaurant_id);

                if (error) throw error;
// ELIMINAR IMÁGENES ANTERIORES SI FUERON REEMPLAZADAS
const oldBrandingPaths = [];

function getOldBrandingStoragePath(oldURL, newURL) {

    if (!oldURL || oldURL === newURL) return null;

    try {

        const parsedURL = new URL(oldURL);

        const expectedHost = "bmmjkwuolwhrbmnsncws.supabase.co";

        const storagePrefix =
            "/storage/v1/object/public/product-images/";

        if (
            parsedURL.hostname !== expectedHost ||
            !parsedURL.pathname.startsWith(storagePrefix)
        ) {
            return null;
        }

        const storagePath = decodeURIComponent(
            parsedURL.pathname.slice(storagePrefix.length)
        );

        const restaurantFolder = storagePath.split("/")[0];

        if (
            restaurantFolder !== membership.restaurant_id ||
            !storagePath.startsWith(`${membership.restaurant_id}/branding/`)
        ) {
            return null;
        }

        return storagePath;

    } catch {
        return null;
    }
}

const oldLogoPath = getOldBrandingStoragePath(
    restaurant.logo_path,
    logoPath
);

const oldCoverPath = getOldBrandingStoragePath(
    restaurant.cover_image_path,
    coverPath
);

if (oldLogoPath) oldBrandingPaths.push(oldLogoPath);
if (oldCoverPath) oldBrandingPaths.push(oldCoverPath);

if (oldBrandingPaths.length > 0) {

    const { error: deleteError } = await supabaseClient
        .storage
        .from("product-images")
        .remove(oldBrandingPaths);

    if (deleteError) {
        console.error(
            "No se pudieron eliminar las imágenes anteriores:",
            deleteError
        );
    }
}
                userRestaurants[currentRestaurantIndex].restaurants = {
                    ...restaurant,
                    name,
                    description,
                    primary_color: primaryColor,
                    secondary_color: secondaryColor,
                    font_family: fontFamily,
                    logo_path: logoPath,
                    cover_image_path: coverPath
                };

                await loadRestaurantDashboard(currentRestaurantIndex);

                alert("Personalización guardada correctamente.");

            } catch (error) {

                console.error("Error al guardar personalización:", error);
    // LIMPIAR IMÁGENES NUEVAS SI FALLÓ EL GUARDADO
    if (uploadedBrandingPaths.length > 0) {

        const { error: cleanupError } = await supabaseClient
            .storage
            .from("product-images")
            .remove(uploadedBrandingPaths);

        if (cleanupError) {
            console.error(
                "No se pudieron limpiar las imágenes nuevas:",
                cleanupError
            );
        }
    }
                errorBox.textContent =
                    error.message || "No pudimos guardar los cambios.";

                errorBox.hidden = false;

                saveButton.disabled = false;
                saveButton.textContent = "Guardar personalización";
            }
        });
}


// =========================================
// ACTIVAR / DESACTIVAR CATEGORÍA
// =========================================

async function toggleCategory(categoryId, currentlyActive) {

    const membership = userRestaurants[currentRestaurantIndex];

    const action = currentlyActive ? "desactivar" : "activar";

    if (!confirm(`¿Querés ${action} esta categoría?`)) return;

    const { error } = await supabaseClient
        .from("categories")
        .update({ is_active: !currentlyActive })
        .eq("id", categoryId)
        .eq("restaurant_id", membership.restaurant_id);

    if (error) {
        console.error("Error al cambiar estado de categoría:", error);
        alert("No pudimos modificar el estado de la categoría.");
        return;
    }

    await loadRestaurantDashboard(currentRestaurantIndex);

    alert(`Categoría ${currentlyActive ? "desactivada" : "activada"} correctamente.`);
}

// =========================================
// ORDENAR CATEGORÍAS
// =========================================

async function moveCategory(categoryId, direction) {

    const membership = userRestaurants[currentRestaurantIndex];

    const currentIndex = currentCategories.findIndex(
        category => category.id === categoryId
    );

    const targetIndex = currentIndex + direction;

    if (
        currentIndex === -1 ||
        targetIndex < 0 ||
        targetIndex >= currentCategories.length
    ) {
        return;
    }

    const currentCategory = currentCategories[currentIndex];
    const targetCategory = currentCategories[targetIndex];

    const currentOrder = currentCategory.sort_order;
    const targetOrder = targetCategory.sort_order;

    const { error: firstError } = await supabaseClient
        .from("categories")
        .update({ sort_order: targetOrder })
        .eq("id", currentCategory.id)
        .eq("restaurant_id", membership.restaurant_id);

    if (firstError) {
        console.error("Error al mover categoría:", firstError);
        alert("No pudimos cambiar el orden de la categoría.");
        return;
    }

    const { error: secondError } = await supabaseClient
        .from("categories")
        .update({ sort_order: currentOrder })
        .eq("id", targetCategory.id)
        .eq("restaurant_id", membership.restaurant_id);

    if (secondError) {
        console.error("Error al actualizar la categoría:", secondError);
        alert("No pudimos completar el cambio de orden.");
        await loadRestaurantDashboard(currentRestaurantIndex);
        return;
    }

    await loadRestaurantDashboard(currentRestaurantIndex);
}

// =========================================
// ELIMINAR CATEGORÍA
// =========================================

async function deleteCategory(categoryId) {

    const membership = userRestaurants[currentRestaurantIndex];

    const category = currentCategories.find(
        item => item.id === categoryId
    );

    if (!category) return;

    const { count, error: countError } = await supabaseClient
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("restaurant_id", membership.restaurant_id)
        .eq("category_id", categoryId);

    if (countError) {
        console.error("Error al verificar productos:", countError);
        alert("No pudimos comprobar los productos de esta categoría.");
        return;
    }

    if (count > 0) {
        alert(`No se puede eliminar: esta categoría tiene ${count} producto(s).`);
        return;
    }

    if (!confirm(`¿Querés eliminar definitivamente la categoría "${category.name}"? Esta acción no se puede deshacer.`)) {
        return;
    }

    const { error } = await supabaseClient
        .from("categories")
        .delete()
        .eq("id", categoryId)
        .eq("restaurant_id", membership.restaurant_id);

    if (error) {
        console.error("Error al eliminar categoría:", error);
        alert("No pudimos eliminar la categoría.");
        return;
    }

    await loadRestaurantDashboard(currentRestaurantIndex);

    alert("Categoría eliminada correctamente.");
}

// =========================================
// ABRIR FORMULARIO DE PRODUCTO
// =========================================

async function openProductForm(productId = null) {

    const container = document.getElementById("product-form-container");

    const membership = userRestaurants[currentRestaurantIndex];

    if (!membership) return;

    if (!currentCategories.length) {
        alert("Primero necesitás crear al menos una categoría.");
        return;
    }

    let product = null;

    if (productId) {

        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .eq("id", productId)
            .eq("restaurant_id", membership.restaurant_id)
            .single();

        if (error) {
            console.error("Error al recuperar producto:", error);
            alert("No pudimos recuperar los datos del producto.");
            return;
        }

        product = data;
    }

    const categoryOptions = currentCategories.map(category => `
        <option
            value="${escapeHTML(category.id)}"
            ${product?.category_id === category.id ? "selected" : ""}
            ${!category.is_active && product?.category_id !== category.id ? "disabled" : ""}
        >
            ${escapeHTML(category.name)}${category.is_active ? "" : " (inactiva)"}
        </option>
    `).join("");

    container.innerHTML = `
        <div id="product-form" class="product-form">

            <div class="product-form-header">
                <h3>${product ? "Editar producto" : "Nuevo producto"}</h3>

                <button type="button" id="cancel-product-form">
                    Cancelar
                </button>
            </div>

            <div class="form-group">
                <label for="product-name">Nombre del producto *</label>
                <input
                    type="text"
                    id="product-name"
                    maxlength="150"
                    required
                    value="${escapeHTML(product?.name || "")}"
                    placeholder="Ej. Pizza muzzarella"
                >
            </div>

            <div class="form-group">
                <label for="product-description">Descripción</label>
                <textarea
                    id="product-description"
                    rows="3"
                    maxlength="1000"
                    placeholder="Descripción del producto..."
                >${escapeHTML(product?.description || "")}</textarea>
            </div>

            <div class="form-group">
                <label for="product-price">Precio en pesos uruguayos *</label>
                <input
                    type="number"
                    id="product-price"
                    min="0"
                    step="0.01"
                    required
                    value="${product ? escapeHTML(product.price) : ""}"
                    placeholder="450"
                >
            </div>

            <div class="form-group">
                <label for="product-category">Categoría *</label>
                <select id="product-category" required>
                    ${categoryOptions}
                </select>
            </div>

           <div class="form-group">

    <label for="product-image-file">
        Fotografía del producto
    </label>

    <input
        type="file"
        id="product-image-file"
        accept="image/jpeg,image/png,image/webp"
    >

    <p class="form-help">
        Seleccioná una fotografía JPG, PNG o WebP.
        Podrás ajustar el encuadre antes de subirla.
    </p>

</div>

<div id="image-editor" class="image-editor" hidden>

    <h4>Ajustar encuadre</h4>

    <div class="image-crop-container">
        <canvas
            id="image-crop-canvas"
            width="400"
            height="400">
        </canvas>
    </div>

    <div class="image-editor-controls">

        <label for="image-zoom">
            Ampliar o reducir
        </label>

        <input
            type="range"
            id="image-zoom"
            min="1"
            max="3"
            step="0.01"
            value="1"
        >

        <button
            type="button"
            id="reset-image-crop">
            Restablecer encuadre
        </button>

    </div>

    <div class="image-optimization-info">
        <p id="image-editor-status">
            Ajustá la fotografía para continuar.
        </p>
    </div>

</div>

<div class="product-image-preview">
    <img
        id="product-image-preview"
        src="${escapeHTML(safeImageURL(product?.image_path))}"
        alt="Vista previa del producto"
    >
</div>

<div class="form-group">

    <label for="product-image">
        URL de imagen alternativa
    </label>

    <input
        type="url"
        id="product-image"
        placeholder="https://..."
        value="${escapeHTML(product?.image_path || "")}"
    >

    <p class="form-help">
        Opcional. Podés utilizar una URL externa si no querés subir una fotografía.
    </p>

</div>

            <div class="product-checkboxes">

                <label>
                    <input
                        type="checkbox"
                        id="product-available"
                        ${product?.is_available !== false ? "checked" : ""}
                    >
                    Disponible
                </label>

                <label>
                    <input
                        type="checkbox"
                        id="product-published"
                        ${product?.is_published !== false ? "checked" : ""}
                    >
                    Publicado en el menú
                </label>

            </div>

            <div id="product-form-error" class="login-error" hidden></div>

            <button type="button" id="save-product-button">
                ${product ? "Guardar cambios" : "Crear producto"}
            </button>

        </div>
    `;
container.scrollIntoView({
    behavior: "smooth",
    block: "start"
});
    
const form = document.getElementById("product-form");
const imageInput = document.getElementById("product-image");
const imagePreview = document.getElementById("product-image-preview");

const fileInput = document.getElementById("product-image-file");
const imageEditor = document.getElementById("image-editor");
const cropCanvas = document.getElementById("image-crop-canvas");
const cropContext = cropCanvas.getContext("2d");
const zoomInput = document.getElementById("image-zoom");
const resetCropButton = document.getElementById("reset-image-crop");
const editorStatus = document.getElementById("image-editor-status");

let cropImage = null;
let cropScale = 1;
let baseScale = 1;
let offsetX = 0;
let offsetY = 0;
let optimizedImageBlob = null;
let previewObjectURL = null;
let dragStart = null;
let renderVersion = 0;

document.getElementById("cancel-product-form")
    .addEventListener("click", () => {
        if (previewObjectURL) {
            URL.revokeObjectURL(previewObjectURL);
        }
        container.innerHTML = "";
    });

function clampCropPosition() {
    const width = cropImage.width * baseScale * cropScale;
    const height = cropImage.height * baseScale * cropScale;

    offsetX = Math.min(0, Math.max(cropCanvas.width - width, offsetX));
    offsetY = Math.min(0, Math.max(cropCanvas.height - height, offsetY));
}

function drawCrop() {
    if (!cropImage) return;

    const width = cropImage.width * baseScale * cropScale;
    const height = cropImage.height * baseScale * cropScale;

    clampCropPosition();

    cropContext.clearRect(0, 0, cropCanvas.width, cropCanvas.height);
    cropContext.drawImage(
        cropImage,
        offsetX,
        offsetY,
        width,
        height
    );

    createOptimizedPreview();
}

function createOptimizedPreview() {
    const version = ++renderVersion;

    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = 1200;
    outputCanvas.height = 1200;

    const outputContext = outputCanvas.getContext("2d");

    outputContext.drawImage(
        cropCanvas,
        0,
        0,
        1200,
        1200
    );

    outputCanvas.toBlob(blob => {
        if (version !== renderVersion || !blob) return;

        if (blob.type !== "image/webp") {
    editorStatus.textContent =
        "No se pudo generar WebP. Probá con otro navegador.";
    optimizedImageBlob = null;
    return;
}

        optimizedImageBlob = blob;

        if (previewObjectURL) {
            URL.revokeObjectURL(previewObjectURL);
        }

        previewObjectURL = URL.createObjectURL(blob);
        imagePreview.src = previewObjectURL;

        const sizeKB = Math.round(blob.size / 1024);

      editorStatus.textContent =
    `Fotografía lista para guardar: 1200 × 1200 px · ${sizeKB} KB · WebP`;
    }, "image/webp", 0.82);
}

fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        editorStatus.textContent = "Formato no compatible. Seleccioná JPG, PNG o WebP.";
        fileInput.value = "";
        return;
    }

    if (file.size > 15 * 1024 * 1024) {
        editorStatus.textContent = "La fotografía no puede superar los 15 MB.";
        fileInput.value = "";
        return;
    }

    imageInput.value = "";
optimizedImageBlob = null;

editorStatus.textContent = "Procesando fotografía y optimizando imagen...";
imagePreview.removeAttribute("src");

const imageURL = URL.createObjectURL(file);
    const newImage = new Image();

    newImage.onload = () => {
        if (cropImage?.src?.startsWith("blob:")) {
            URL.revokeObjectURL(cropImage.src);
        }

        cropImage = newImage;

        baseScale = Math.max(
            cropCanvas.width / cropImage.width,
            cropCanvas.height / cropImage.height
        );

        cropScale = 1;
        offsetX = (cropCanvas.width - cropImage.width * baseScale) / 2;
        offsetY = (cropCanvas.height - cropImage.height * baseScale) / 2;

        zoomInput.value = "1";
        imageEditor.hidden = false;

        drawCrop();

        URL.revokeObjectURL(imageURL);
    };

    newImage.onerror = () => {
        URL.revokeObjectURL(imageURL);
        editorStatus.textContent = "No pudimos abrir esa fotografía.";
    };

    newImage.src = imageURL;
});

zoomInput.addEventListener("input", () => {
    if (!cropImage) return;

    cropScale = Number(zoomInput.value);
    drawCrop();
});

resetCropButton.addEventListener("click", () => {
    if (!cropImage) return;

    cropScale = 1;
    offsetX = (cropCanvas.width - cropImage.width * baseScale) / 2;
    offsetY = (cropCanvas.height - cropImage.height * baseScale) / 2;

    zoomInput.value = "1";
    drawCrop();
});

cropCanvas.addEventListener("pointerdown", event => {
    if (!cropImage) return;

    dragStart = {
        x: event.clientX,
        y: event.clientY,
        offsetX,
        offsetY
    };

    cropCanvas.setPointerCapture(event.pointerId);
});

cropCanvas.addEventListener("pointermove", event => {
    if (!dragStart || !cropImage) return;

    const rect = cropCanvas.getBoundingClientRect();
    const scaleX = cropCanvas.width / rect.width;
    const scaleY = cropCanvas.height / rect.height;

    offsetX = dragStart.offsetX +
        (event.clientX - dragStart.x) * scaleX;

    offsetY = dragStart.offsetY +
        (event.clientY - dragStart.y) * scaleY;

    drawCrop();
});

cropCanvas.addEventListener("pointerup", () => {
    dragStart = null;
});

cropCanvas.addEventListener("pointercancel", () => {
    dragStart = null;
});

imageInput.addEventListener("input", () => {
    if (fileInput.files.length) {
        fileInput.value = "";
    }

    cropImage = null;
    optimizedImageBlob = null;
    imageEditor.hidden = true;

    if (previewObjectURL) {
        URL.revokeObjectURL(previewObjectURL);
        previewObjectURL = null;
    }

    imagePreview.src = safeImageURL(imageInput.value.trim());
});


  document.getElementById("save-product-button")
    .addEventListener("click", async () => {

        const saveButton = document.getElementById("save-product-button");
        const errorBox = document.getElementById("product-form-error");

        errorBox.hidden = true;

        const name = document.getElementById("product-name").value.trim();
        const description = document.getElementById("product-description").value.trim();
        const price = Number(document.getElementById("product-price").value);
        const categoryId = document.getElementById("product-category").value;
        let imagePath = document.getElementById("product-image").value.trim();
        const isAvailable = document.getElementById("product-available").checked;
        const isPublished = document.getElementById("product-published").checked;

        if (!name) {
            errorBox.textContent = "Ingresá el nombre del producto.";
            errorBox.hidden = false;
            return;
        }

        if (!Number.isFinite(price) || price < 0) {
            errorBox.textContent = "Ingresá un precio válido.";
            errorBox.hidden = false;
            return;
        }

        if (imagePath && !/^https?:\/\//i.test(imagePath)) {
            errorBox.textContent = "La imagen debe tener una URL HTTP o HTTPS válida.";
            errorBox.hidden = false;
            return;
        }

        if (!currentCategories.some(category => category.id === categoryId)) {
            errorBox.textContent = "Seleccioná una categoría válida.";
            errorBox.hidden = false;
            return;
        }

        saveButton.disabled = true;
        saveButton.textContent = "Guardando...";

        const productData = {
            restaurant_id: membership.restaurant_id,
            category_id: categoryId,
            name,
            description,
            price,
            image_path: imagePath || null,
            is_available: isAvailable,
            is_published: isPublished
        };

        let uploadedImagePath = null;

try {

    // SUBIR IMAGEN OPTIMIZADA A SUPABASE STORAGE

    if (fileInput.files.length && !optimizedImageBlob) {
        throw new Error(
            "La imagen todavía se está procesando. Esperá unos segundos e intentá nuevamente."
        );
    }

    if (optimizedImageBlob) {
editorStatus.textContent = "Subiendo fotografía a Supabase Storage...";
        const fileName =
            `${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;

        const storagePath =
            `${membership.restaurant_id}/${fileName}`;

        const { error: uploadError } = await supabaseClient
            .storage
            .from("product-images")
            .upload(storagePath, optimizedImageBlob, {
                contentType: "image/webp",
                cacheControl: "31536000",
                upsert: false
            });

        if (uploadError) throw uploadError;

        uploadedImagePath = storagePath;
editorStatus.textContent = "Fotografía subida. Guardando producto...";
        const { data: publicURLData } = supabaseClient
            .storage
            .from("product-images")
            .getPublicUrl(storagePath);

        imagePath = publicURLData.publicUrl;

        productData.image_path = imagePath;
    }

    let error;

            if (product) {

                ({ error } = await supabaseClient
                    .from("products")
                    .update(productData)
                    .eq("id", product.id)
                    .eq("restaurant_id", membership.restaurant_id));

            } else {

                const { data: existingProducts, error: orderError } =
                    await supabaseClient
                        .from("products")
                        .select("sort_order")
                        .eq("restaurant_id", membership.restaurant_id)
                        .order("sort_order", { ascending: false })
                        .limit(1);

                if (orderError) throw orderError;

                const nextOrder = existingProducts?.length
                    ? (existingProducts[0].sort_order || 0) + 1
                    : 1;

                productData.sort_order = nextOrder;

                ({ error } = await supabaseClient
                    .from("products")
                    .insert(productData));
            }

            if (error) throw error;
if (optimizedImageBlob) {
    editorStatus.textContent = "Producto guardado correctamente.";
}
    
// ELIMINAR IMAGEN ANTERIOR SI FUE REEMPLAZADA
console.log("DIAGNÓSTICO REEMPLAZO DE IMAGEN", {
    editingProduct: !!product,
    uploadedImagePath,
    previousImagePath: product?.image_path
});
    
if (product && uploadedImagePath && product.image_path) {

    try {

        const oldImageURL = new URL(product.image_path);

        const expectedHost = "bmmjkwuolwhrbmnsncws.supabase.co";
        const storagePrefix =
            "/storage/v1/object/public/product-images/";

        if (
            oldImageURL.hostname === expectedHost &&
            oldImageURL.pathname.startsWith(storagePrefix)
        ) {

            const oldStoragePath = decodeURIComponent(
                oldImageURL.pathname.slice(storagePrefix.length)
            );

            const oldRestaurantFolder = oldStoragePath.split("/")[0];

            // Solo borrar imágenes de la carpeta del restaurante actual.
            if (
                oldRestaurantFolder === membership.restaurant_id &&
                oldStoragePath !== uploadedImagePath
            ) {

                const { error: deleteImageError } = await supabaseClient
                    .storage
                    .from("product-images")
                    .remove([oldStoragePath]);

                if (deleteImageError) {
                    console.error(
                        "No se pudo eliminar la imagen anterior:",
                        deleteImageError
                    );
                }
            }
        }

    } catch (cleanupError) {

        console.error(
            "Error al procesar la imagen anterior:",
            cleanupError
        );

    }
}

            container.innerHTML = "";

            await loadRestaurantDashboard(currentRestaurantIndex);

            alert(product
                ? "Producto actualizado correctamente."
                : "Producto creado correctamente."
            );

        } catch (error) {

            console.error("Error al guardar producto:", error);
if (uploadedImagePath) {
    const { error: cleanupError } = await supabaseClient
        .storage
        .from("product-images")
        .remove([uploadedImagePath]);

    if (cleanupError) {
        console.error("No se pudo limpiar la imagen subida:", cleanupError);
    }
}
            errorBox.textContent =
                error.message || "No pudimos guardar el producto.";

            errorBox.hidden = false;

            saveButton.disabled = false;
            saveButton.textContent = product
                ? "Guardar cambios"
                : "Crear producto";
        }

    });
}

// =========================================
// ELIMINAR PRODUCTO
// =========================================


async function deleteProduct(productId, productName) {

    const confirmed = confirm(
        `¿Estás seguro de que querés eliminar "${productName}"?\n\nEsta acción no se puede deshacer.`
    );

    if (!confirmed) return;

    const membership = userRestaurants[currentRestaurantIndex];

    // Recuperar la imagen antes de eliminar el producto.
    const { data: productToDelete, error: fetchError } =
        await supabaseClient
            .from("products")
            .select("image_path")
            .eq("id", productId)
            .eq("restaurant_id", membership.restaurant_id)
            .single();

    if (fetchError) {
        console.error("Error al recuperar imagen del producto:", fetchError);
        alert("No se pudo recuperar el producto. No se eliminó nada.");
        return;
    }

    // Eliminar el producto de la base de datos.
    const { error } = await supabaseClient
        .from("products")
        .delete()
        .eq("id", productId)
        .eq("restaurant_id", membership.restaurant_id);

    if (error) {
        console.error("Error al eliminar producto:", error);
        alert("No se pudo eliminar el producto. Verificá tus permisos.");
        return;
    }

    // Eliminar la imagen si pertenece al bucket del restaurante.
    if (productToDelete.image_path) {

        try {

            const imageURL = new URL(productToDelete.image_path);

            const expectedHost = "bmmjkwuolwhrbmnsncws.supabase.co";
            const storagePrefix =
                "/storage/v1/object/public/product-images/";

            if (
                imageURL.hostname === expectedHost &&
                imageURL.pathname.startsWith(storagePrefix)
            ) {

                const storagePath = decodeURIComponent(
                    imageURL.pathname.slice(storagePrefix.length)
                );

                const restaurantFolder = storagePath.split("/")[0];

                if (restaurantFolder === membership.restaurant_id) {

                    console.log("DIAGNÓSTICO STORAGE DELETE", {
    storagePath,
    restaurantFolder,
    restaurantId: membership.restaurant_id
});

const { data: deletedFiles, error: storageError } = await supabaseClient
    .storage
    .from("product-images")
    .remove([storagePath]);

console.log("RESPUESTA STORAGE DELETE", {
    deletedFiles,
    storageError
});

if (storageError) {
    console.error("ERROR AL ELIMINAR IMAGEN:", storageError);
}
                }
            }

        } catch (storageError) {

            console.error(
                "Error al procesar la imagen del producto:",
                storageError
            );

        }
    }

    await loadRestaurantDashboard(currentRestaurantIndex);

    alert("Producto eliminado correctamente.");
}

// =========================================
// INICIAR SESIÓN
// =========================================

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();
    hideError();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "Ingresando...";

    try {

        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        currentUser = data.user;

        userRestaurants = await getUserRestaurants(currentUser.id);

        renderDashboard();

    } catch (error) {

        console.error("Error de autenticación:", error);

        await supabaseClient.auth.signOut();

        showError(
            error.message === "Invalid login credentials"
                ? "Correo electrónico o contraseña incorrectos."
                : error.message || "No se pudo iniciar sesión."
        );

    } finally {

        loginButton.disabled = false;
        loginButton.textContent = "Iniciar sesión";
    }
});

// =========================================
// CERRAR SESIÓN
// =========================================

async function logout() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error("Error al cerrar sesión:", error);
        return;
    }

    window.location.reload();
}
