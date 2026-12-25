# Purchases may have no price, and those stay out of the average cost

A purchase records stock bought, and its price is optional. Restocking after a trip to the shop should take a tap per skein, and asking for what each row cost would make people skip it, or type a made-up number. A purchase without a price raises On hand like any other, but neither its quantity nor a cost counts towards the average unit cost, and it adds nothing to the totals in Finances. Its price can be added later, and then counts as if it had been there from the start.

No price is not a price of 0. A price of 0 means the stock was free, and it lowers the average.

We considered three alternatives. Requiring the price keeps every cost complete, but gets in the way of counting stock, which people do far more often. Storing 0 for a missing price needs no new case, but makes stock look free, so project costs and suggested prices come out too low with nothing to show why. Recording unpriced stock as an adjustment keeps purchases complete, but says a count was corrected when something was bought, and leaves nowhere to add the price later.

**Consequences**

- The average unit cost is the total price of the priced purchases over the quantity of those same purchases. Summing the quantity of all purchases would quietly count the unpriced ones as free.
- The average may rest on only some of the stock on hand. A variant whose purchases all lack a price has no average cost, and is treated as one never bought.
- A finished project's consumption keeps the unit cost it was frozen with, so adding a price later doesn't change what that project cost.
- Stock already owned when a material is added is a purchase only when a price is given; otherwise it is an adjustment, as nothing was bought.
