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
    }

    init()
    {
        this.field.Render();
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

            let tile = new Tile(x, y, TILE_WALL);
            this.tiles[i] = tile;
        }
    }

    Render()
    {
        Utils.Empty(this.container);

        for(let i in this.tiles)
            this.container.append(this.tiles[i].html);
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
            swords: {count: 2},
        };

        for(let i in this.tiles)
            this.SetTile(this.tiles[i], TILE_WALL);

        let rooms = this.MakeRooms(params.rooms, params.width, params.height);
        for(let i in rooms)
        {
            let room = rooms[i];

            for(let x = room.x0; x < room.x1; x++)
                for(let y = room.y0; y < room.y1; y++)
                    this.SetTileAt(x, y, TILE_VOID);
        }

        let hx = this.MakeHallways(rooms, params.hallwaysX, true);
        for(let i in hx)
        {
            for(let x = 0; x < this.width; x++)
                this.SetTileAt(x, hx[i], TILE_VOID);
        }

        let hy = this.MakeHallways(rooms, params.hallwaysY, false);
        for(let i in hy)
        {
            for(let y = 0; y < this.height; y++)
                this.SetTileAt(hy[i], y, TILE_VOID);
        }

        this.Spawn(TILE_SWORD,  params.swords.count);
        this.Spawn(TILE_POTION, params.potions.count);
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

        for(let i = 0; i < _count; i++)
        {
            let tile = Utils.RandomArray(freeTiles);
            this.SetTile(tile, _tile);
            freeTiles.splice(freeTiles.indexOf(tile), 1);
        }
    }

    GetTile(x, y)
    {
        if(x < 0 || x > this.width || y < 0 || y > this.height)
            return null;
        
        return this.tiles[x + y * this.width];
    }
    SetTile(_tile, _type)
    {
        if(_tile.type == _type)
            return;

        _tile.type = _type;
        _tile.Render();
        this.container.append(_tile.html);
    }
    SetTileAt(x, y, _type)
    {
        let tile = this.GetTile(x, y);
        if(tile == null || tile.type == _type)
            return;

        tile.type = _type;
        tile.Render();
        this.container.append(tile.html);
    }
}

class Tile
{
    constructor(x, y, _type)
    {
        this.x      = x;
        this.y      = y;
        this.type   = _type;

        this.html = null;
        this.Render();
    }

    get className()
    {
        return TILE_CLASSES[this.type];
    }

    Render()
    {
        if(this.html != null)
        {
            this.html.remove();
            this.html = null;
        }

        let tile = document.createElement('div');

        tile.classList.add('tile');
        if(this.type != TILE_VOID)
            tile.classList.add(this.className);

        tile.style.top  = `${TILE_SIZE * this.y}px`;
        tile.style.left = `${TILE_SIZE * this.x}px`;
        this.html = tile;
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