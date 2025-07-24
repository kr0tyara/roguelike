const   TILE_SIZE       = 50,

        TILE_VOID       = 0,
        TILE_WALL       = 1,
        TILE_POTION     = 2,
        TILE_SWORD      = 3,
        TILE_ENEMY      = 4,
        TILE_PLAYER     = 5,
        
        TILE_CLASSES    = ['', 'tileW', 'tileHP', 'tileSW', 'tileE', 'tileP'];

class Game
{
    constructor()
    {
        this.field = new Field(40, 24);
        this.field.GenerateLevel();

        this.player = this.field.player;

        window.addEventListener('keydown', this.KeyDown.bind(this));
    }

    init()
    {
        this.field.Render();
    }

    KeyDown(e)
    {
        switch(e.code)
        {
            case 'KeyW':
            case 'ArrowUp':
                this.field.Move(this.player, this.player.x, this.player.y - 1);
                break;
                
            case 'KeyA':
            case 'ArrowLeft':
                this.field.Move(this.player, this.player.x - 1, this.player.y);
                break;
                
            case 'KeyS':
            case 'ArrowDown':
                this.field.Move(this.player, this.player.x, this.player.y + 1);
                break;
                
            case 'KeyD':
            case 'ArrowRight':
                this.field.Move(this.player, this.player.x + 1, this.player.y);
                break;

            case 'Space':
                this.player.Attack();
                break;
        }
    }
}

class Field
{
    constructor(_width, _height)
    {
        this.width  = _width;
        this.height = _height;

        this.container = document.querySelector('.field');
        this.tiles  = new Array(this.width * this.height);

        for(let i = 0; i < this.tiles.length; i++)
        {
            let x = i % this.width;
            let y = Math.floor(i / this.width);

            let tile = new Tile(x, y, TILE_VOID);
            this.tiles[i] = tile;
        }

        this.player = null;
    }

    Render()
    {
        Utils.Empty(this.container);

        for(let i in this.tiles)
        {
            let tile = this.tiles[i];
            this.container.append(tile.html);
        }
    }

    GenerateLevel()
    {
        let params = {
            rooms: {min: 5, max: 10},
            width: {min: 3, max: 8},
            height: {min: 3, max: 8},

            hallwaysX: {min: 3, max: 5},
            hallwaysY: {min: 3, max: 5},

            potions: {count: 10},
            swords:  {count: 2},
            enemies: {count: 10},
        };

        for(let i in this.tiles)
            this.ReplaceTile(this.tiles[i], TILE_WALL);

        let rooms = this.MakeRooms(params.rooms, params.width, params.height);
        for(let i in rooms)
        {
            let room = rooms[i];

            for(let x = room.x0; x < room.x1; x++)
                for(let y = room.y0; y < room.y1; y++)
                    this.ReplaceTileAt(x, y, TILE_VOID);
        }

        let hx = this.MakeHallways(rooms, params.hallwaysX, true);
        for(let i in hx)
        {
            for(let x = 0; x < this.width; x++)
                this.ReplaceTileAt(x, hx[i], TILE_VOID);
        }

        let hy = this.MakeHallways(rooms, params.hallwaysY, false);
        for(let i in hy)
        {
            for(let y = 0; y < this.height; y++)
                this.ReplaceTileAt(hy[i], y, TILE_VOID);
        }

        this.Spawn(TILE_SWORD,  params.swords.count);
        this.Spawn(TILE_POTION, params.potions.count);
        this.Spawn(TILE_ENEMY,  params.enemies.count);

        this.player = this.Spawn(TILE_PLAYER, 1)[0];
    }

    MakeRooms(_limit, _widthLimit, _heightLimit)
    {
        let roomsCount = Utils.Random(_limit.min, _limit.max);
        let rooms = new Array(roomsCount);

        for(let i = 0; i < roomsCount; i++)
        {
            let x0 = Utils.Random(1, this.width  - _widthLimit.min - 1);
            let y0 = Utils.Random(1, this.height - _widthLimit.min - 1);

            let width  = Utils.Random(_widthLimit.min, _widthLimit.max);
            if(x0 + width > this.width - 1)
                width -= (x0 + width) - (this.width - 1);

            let height = Utils.Random(_heightLimit.min, _heightLimit.max);
            if(y0 + height > this.height - 1)
                height -= (y0 + height) - (this.height - 1);
            
            rooms[i] = {x0, y0, x1: x0 + width - 1, y1: y0 + height - 1};
        }

        return rooms;
    }

    MakeHallways(_rooms, _limit, _horizontal)
    {
        let intervals = _rooms.map((_room) => {
            return (_horizontal ? [_room.y0, _room.y1] : [_room.x0, _room.x1]);
        });

        intervals.sort((a, b) => a[1] - b[1]);

        let hallways = [];
        // Добавляем линии, чтобы пересечь все возможные комнаты
        while(intervals.length > 0 && hallways.length < _limit.max)
        {
            let point = intervals[0][1];
            hallways.push(point);

            // Убираем интервалы, которые пересекает текущая линия
            intervals = intervals.filter((_interval) => !(_interval[0] <= point && point <= _interval[1]));
        }

        // Добавляем коридоры, если их получилось меньше минимума
        if(hallways.length < _limit.min)
        {
            let count = _limit.min - hallways.length;

            for(let i = 0; i < count; i++)
            {
                let available = [];

                // Исключаем уже существующие коридоры
                for(let j = 0; j < (_horizontal ? this.height : this.width); j++)
                    if(!hallways.includes(j) && !hallways.includes(j - 1) && !hallways.includes(j + 1))
                        available.push(j);

                hallways.push(Utils.RandomArray(available));
            }
        }

        return hallways;
    }

    Spawn(_tile, _count)
    {
        let freeTiles = this.tiles.filter((_tile) => _tile.type == TILE_VOID);
        if(freeTiles.length < _count)
        {
            console.error(`Недостаточно свободных клеток!\nДоступно: ${freeTiles.length}\nТребуется: ${_count}`);
            return;
        }

        let newTiles = [];
        for(let i = 0; i < _count; i++)
        {
            let place = Utils.RandomArray(freeTiles);
            
            let tile = this.ReplaceTile(place, _tile);
            newTiles.push(tile);

            freeTiles.splice(freeTiles.indexOf(tile), 1);
        }

        return newTiles;
    }

    CreateTile(x, y, _type)
    {
        let existingTile = this.GetTile(x, y);
        if(existingTile == null)
            return;

        existingTile.Dispose();

        let tileClass = Tile;
        switch(_type)
        {
            case TILE_PLAYER:
                tileClass = Player;
                break;
            
            case TILE_ENEMY:
                tileClass = Enemy;
                break;

            case TILE_SWORD:
                tileClass = Sword;
                break;

            case TILE_POTION:
                tileClass = Potion;
                break;
        }

        let tile = new tileClass(x, y, _type);
        tile.Init();
        this.container.append(tile.html);
        this.tiles[x + y * this.width] = tile;
        return tile;
    }

    GetTile(x, y)
    {
        if(x < 0 || x > this.width || y < 0 || y > this.height)
            return null;
        
        return this.tiles[x + y * this.width];
    }
    ReplaceTile(_tile, _type)
    {
        return this.CreateTile(_tile.x, _tile.y, _type);
    }
    ReplaceTileAt(x, y, _type)
    {
        return this.CreateTile(x, y, _type);
    }
    IsTileFree(x, y)
    {
        let tile = this.GetTile(x, y);

        if(tile == null)
            return true;

        return tile.type == TILE_VOID;
    }
    GetNeighbourTiles(_tile)
    {
        let rays = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
        let neighbours = [];
        
        for(let i in rays)
        {
            let ray = rays[i];
            let tile = this.GetTile(_tile.x + ray[0], _tile.y + ray[1]);
            if(tile != null)
                neighbours.push(tile);
        }

        return neighbours;
    }

    Move(_tile, x, y)
    {
        let path = this.GetTile(x, y);
        if(path == null || !path.walkable)
            return;

        path.x = _tile.x;
        path.y = _tile.y;

        _tile.x = x;
        _tile.y = y;

        let i = this.tiles.indexOf(path);
        let j = this.tiles.indexOf(_tile);
        
        this.tiles[i] = _tile;
        this.tiles[j] = path;

        if(_tile.entity && path.consumable)
        {
            path.Consume(_tile);
            this.ReplaceTile(path, TILE_VOID);
        }
    }
}

class Tile
{
    constructor(x, y, _type)
    {
        this._x     = x;
        this._y     = y;
        this._type  = _type;

        this.html       = null;
        this.walkable   = _type == TILE_VOID;
        this.consumable = false;
        this.entity     = false;
    }

    Init()
    {
        this.Render();
    }
    
    Render()
    {
        if(this.html != null)
        {
            this.Dispose();
        }

        let tile = document.createElement('div');

        tile.classList.add('tile');
        if(this.type != TILE_VOID)
            tile.classList.add(this.className);

        tile.style.top  = `${TILE_SIZE * this.y}px`;
        tile.style.left = `${TILE_SIZE * this.x}px`;
        this.html = tile;
    }

    Dispose()
    {
        if(this.html != null)
        {
            this.html.remove();
            this.html = null;
        }
    }

    set x(_value)
    {
        this._x = _value;
        if(this.html != null)
            this.html.style.left = `${this._x * TILE_SIZE}px`;

        return this._x;
    }
    get x()
    {
        return this._x;
    }

    set y(_value)
    {
        this._y = _value;
        if(this.html != null)
            this.html.style.top = `${this._y * TILE_SIZE}px`;

        return this._x;
    }
    get y()
    {
        return this._y;
    }

    set type(_value)
    {
        this._type = _value;
        if(this.html != null)
            this.html.className = `tile ${this.className}`;

        return this._type;
    }
    get type()
    {
        return this._type;
    }

    get className()
    {
        return TILE_CLASSES[this.type];
    }
}

class Consumable extends Tile
{
    constructor(x, y, _type)
    {
        super(x, y, _type);

        this.walkable   = true;
        this.consumable = true;
    }

    Consume(_by)
    {
    }
}
class Potion extends Consumable
{
    constructor(x, y)
    {
        super(x, y, TILE_POTION);
    }

    Consume(_by)
    {
        _by.health = _by.maxHealth;
    }
}
class Sword extends Consumable
{
    constructor(x, y)
    {
        super(x, y, TILE_SWORD);
    }

    Consume(_by)
    {
        _by.attack += 35;
    }
}

class Entity extends Tile
{
    constructor(x, y, _type, _maxHealth)
    {
        super(x, y, _type);

        this.maxHealth = _maxHealth;
        this._health   = this.maxHealth;

        this.attack    = 35;

        this.entity    = true;
    }

    Render()
    {
        super.Render();

        this.healthBar = document.createElement('div');
        this.healthBar.className = 'health';
        this.healthBar.style.width = `${this.health / this.maxHealth * 100}%`;
        this.html.appendChild(this.healthBar);
    }
    Dispose()
    {
        super.Dispose();

        if(this.healthBar != null)
        {
            this.healthBar.remove();
            this.healthBar = null;
        }
    }

    Attack()
    {
        let targets = game.field.GetNeighbourTiles(this);
        for(let i in targets)
        {
            let target = targets[i];

            if(target.entity)
                target.Hurt(this.attack);
        }
    }

    Hurt(_damage)
    {
        this.health -= _damage;
        if(this.health <= 0)
        {
            game.field.ReplaceTile(this, TILE_VOID);
        }
    }

    get health()
    {
        return this._health;
    }
    set health(_value)
    {
        this._health = Math.min(_value, this.maxHealth);
        if(this.healthBar != null)
            this.healthBar.style.width = `${this._health / this.maxHealth * 100}%`;

        return this._health;
    }
}

class Player extends Entity
{
    constructor(x, y)
    {
        super(x, y, TILE_PLAYER, 100);
    }
}
class Enemy extends Entity
{
    constructor(x, y)
    {
        super(x, y, TILE_ENEMY, 100);
    }
}

class Utils
{
    static Empty(_container)
    {
        while(_container.hasChildNodes())
        {
            _container.removeChild(_container.firstChild);
        }
    }

    static Random(_min, _max)
    {
        return Math.floor(_min + Math.random() * (_max - _min + 1));
    }
    static RandomArray(_array)
    {
        return _array[Utils.Random(0, _array.length - 1)];
    }
}