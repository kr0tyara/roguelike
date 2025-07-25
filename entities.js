class Entity extends Tile
{
    constructor(x, y, _field, _type, _maxHealth, _attack)
    {
        super(x, y, _field, _type);

        this.alive     = true;
        this.maxHealth = _maxHealth;
        this._health   = this.maxHealth;

        this.attack    = _attack;
        this._armed    = 0;

        this.hurtAnimation = null;
    }

    Render()
    {
        super.Render();

        this.healthBar = document.createElement('div');
        this.healthBar.className = 'health';
        this.healthBar.style.width = `${this.health / this.maxHealth * 100}%`;
        this.html.appendChild(this.healthBar);

        this.armedIcon = document.createElement('div');
        this.armedIcon.className = 'armed';
        this.armedIcon.style.display = 'none';
        this.html.appendChild(this.armedIcon);
    }
    Dispose()
    {
        super.Dispose();

        this.healthBar.remove();
        this.armedIcon.remove();

        delete this.healthBar;
        delete this.armedIcon;
    }

    Move(_dx, _dy)
    {
        return this.field.Move(this, this.x + _dx, this.y + _dy);
    }
    Attack()
    {
    }
    Consume(_item)
    {
        _item.OnConsume(this);
    }
    
    OnTick()
    {
    }

    Hurt(_damage)
    {
        this.health -= _damage;

        if(this.html != null)
        {
            this.html.classList.add('hurt');

            if(this.hurtAnimation != null)
                clearTimeout(this.hurtAnimation);

            this.hurtAnimation = setTimeout(this.FinishHurtAnimation.bind(this), 200);
        }
    }
    FinishHurtAnimation()
    {
        this.hurtAnimation = null;

        if(this.html != null)
            this.html.classList.remove('hurt');

        if(!this.alive)
            this.Destroy();
    }

    Die()
    {
    }
    Destroy()
    {
        this.field.ReplaceTile(this, TILE_VOID);
    }

    get health()
    {
        return this._health;
    }
    set health(_value)
    {
        this._health = Math.min(_value, this.maxHealth);
        if(this._health <= 0 && this.alive)
        {
            this._health = 0;
            this.alive = false;
            this.Die();
        }

        if(this.healthBar != null)
            this.healthBar.style.width = `${this._health / this.maxHealth * 100}%`;

        return this._health;
    }

    get armed()
    {
        return this._armed;
    }
    set armed(_value)
    {
        this._armed = _value;

        if(this.armedIcon != null)
        {
            this.armedIcon.style.display = _value > 0 ? 'block' : 'none';
            this.armedIcon.style.height = `${_value * 12}px`;
        }

        return this._armed;
    }
}

class Player extends Entity
{
    constructor(x, y, _field)
    {
        super(x, y, _field, TILE_PLAYER, 100, 35);

        this.immunityTime = 2;
        this.immunityTick = 0;
    }

    FindTargets()
    {
        let neighbours  = this.field.GetNeighbourTiles(this);
        let targets = [];

        for(let i in neighbours)
        {
            if(neighbours[i] instanceof Entity && neighbours[i].alive)
                targets.push(neighbours[i]);
        }

        return targets;
    }

    Attack()
    {
        let targets  = this.FindTargets();
        let attacked = false;
        
        for(let i in targets)
        {
            targets[i].Hurt(this.attack);
            attacked = true;
        }

        if(attacked)
            this.field.Tick();
    }

    Move(_dx, _dy)
    {
        let moved = super.Move(_dx, _dy);

        if(moved)
        {
            // Чтобы враг не атаковал, как только подходишь к нему
            let targets = this.FindTargets();
            for(let i in targets)
                targets[i].blinded = true;
        }

        this.field.Tick();

        return moved;
    }

    OnTick()
    {
        if(this.immunityTick > 0)
            this.immunityTick--;
    }

    Hurt(_damage)
    {
        if(this.immunityTick > 0)
            return;

        super.Hurt(_damage);
        this.immunityTick = this.immunityTime;
    }

    Die()
    {
        super.Die();
        alert('Игра окончена!\nНажмите любую клавишу, чтобы начать заново.');
        this.field.player = null;
    }
}

class Enemy extends Entity
{
    constructor(x, y, _field, _type)
    {
        super(x, y, _field, _type, 100, 10);

        this.attackCooldown = 1;
        this.attackTick = 0;

        this.blinded = false;

        this.loot = TILE_VOID;
    }

    SniffTarget()
    {
        let targets = this.field.GetNeighbourTiles(this);
        for(let i in targets)
        {
            let target = targets[i];

            if(target instanceof Player)
                return target;
        }

        return null;
    }

    Attack()
    {
        let target = this.SniffTarget();
        if(target != null)
            target.Hurt(this.attack);
    }

    OnTick()
    {
        if(!this.alive)
            return;

        if(this.blinded)
        {
            this.blinded = false;
            return;
        }

        if(this.attackTick > 0)
        {
            this.attackTick--;
            return;
        }

        if(this.SniffTarget() != null)
        {
            if(this.attackTick == 0)
            {
                this.Attack();
                this.attackTick = this.attackCooldown;
            }
        }
        else
            this.DoJob();
    }

    DoJob()
    {
    }
    
    Consume(_item)
    {
        super.Consume(_item);

        if(_item.type == TILE_CONSUMABLE_SWORD)
            this.loot = _item.type;
    }
    Destroy()
    {
        this.field.ReplaceTile(this, this.loot);
        this.field.CheckWin();
    }
}

class Sniffer extends Enemy
{
    constructor(x, y, _field)
    {
        super(x, y, _field, TILE_ENEMY_SNIFFER);
    }

    DoJob()
    {
        let dir = Utils.RandomArray([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]);
        this.Move(dir[0], dir[1]);
    }
}

class Hunter extends Enemy
{
    constructor(x, y, _field)
    {
        super(x, y, _field, TILE_ENEMY_HUNTER);

        this.health = 150;
    }

    DoJob()
    {
        let player = this.field.FindTilesOfType(TILE_PLAYER)[0];
        if(player == null)
            return;

        let dx = player.x - this.x;
        let dy = player.y - this.y;

        let stepX = dx == 0 ? 0 : dx > 0 ? 1 : -1;
        let stepY = dy == 0 ? 0 : dy > 0 ? 1 : -1;

        let tryX = Math.abs(dx) > Math.abs(dy);

        let moved = this.Move(tryX ? stepX : 0, tryX ? 0 : stepY);
        if(!moved)
            this.Move(tryX ? 0 : stepX, tryX ? stepY : 0);
    }
}