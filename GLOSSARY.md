# Ambrie

A workspace for a crocheter: the yarn and tools they have, the patterns and projects they work on, and what they sell.

## Language

### Inventory

**Inventory**:
Every material the workspace owns, sorted into categories.
_Everyday word_: stash (welcome in copy, meaning the whole inventory)

**Category**:
A kind of material, such as yarn or hooks, that names the category fields its materials record.

**Material**:
One thing in the inventory, such as a line of yarn or a set of hooks; it belongs to a category and holds its stock through its variants.
_Avoid_: item, supply

**Variant**:
One version of a material, such as one colour of a yarn, holding its own stock and its own category field values. A material with no variations has exactly one.
_Avoid_: colourway, option

**Category field**:
An attribute a category defines, of kind text or number (such as fibre or hook size), whose value each variant of the category's materials holds.
_Avoid_: custom field, property, attribute

**Colour**:
The exact shade a variant is shown in. Every variant has one, whatever its category.

**Skein size**:
The grams and metres in one skein of a material counted in skeins; part of the material, not a category field.
_Avoid_: weight, length

### Patterns

**Requirement**:
One entry in what a pattern calls for: a named need with an amount (such as "Colour A – main: 300 g of DK yarn"), optionally suggesting a material or variant.
_Avoid_: slot, pattern material

**Tested**:
Said of a pattern its maker has marked as ready to follow. A tested pattern is Ready to make; any other is In the making.
_Avoid_: finished, done, published

### Projects

**Planned use**:
One entry in what a project uses: a variant and how much of it the project plans to use, reserved from the inventory while the project is a work in progress.
_Avoid_: project material, allocation, reservation, set aside

**Consumption**:
What a project actually used of a variant, taken off the inventory when the project is marked Finished.
_Avoid_: usage

**Project**:
One piece being made, whatever its status, from Wishlist to Sold.
_Avoid_: work in progress, WIP (as a name for every project)

**Work in progress**:
A project that is In progress or Paused: started and not yet finished.
_Avoid_: active project

**Finished**:
The status of a project whose making is complete.
_Avoid_: Done, complete

**Sold**:
The status of a finished project that has been sold; a sold project no longer counts as Finished.
