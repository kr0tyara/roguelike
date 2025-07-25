class Consumable extends Tile
{
    constructor(x, y, _field, _type)
    {
        super(x, y, _field, _type);
        this.walkable   = true;
    }

    OnConsume(_by)
    {
        this.field.ReplaceTile(this, TILE_VOID);
    }
}
class Potion extends Consumable
{
    constructor(x, y, _field)
    {
        super(x, y, _field, TILE_CONSUMABLE_POTION);
    }

    OnConsume(_by)
    {
        _by.health = _by.maxHealth;
        super.OnConsume(_by);
    }
}
class Sword extends Consumable
{
    constructor(x, y, _field)
    {
        super(x, y, _field, TILE_CONSUMABLE_SWORD);
    }

    OnConsume(_by)
    {
        _by.attack += (_by instanceof Player ? 35 : 10);
        _by.armed++;
        super.OnConsume(_by);
    }
}