package za.co.crosswithswag.api.domain.catalog;

import java.util.List;

public class CatalogPricingService {

	private final Catalog catalog;

	public CatalogPricingService(Catalog catalog) {
		this.catalog = catalog;
	}

	public int unitPriceCents(String sku, String size) {
		var product = catalog.requireProduct(sku);
		product.requireSize(size);
		return product.priceCents();
	}

	public int subtotalCents(List<LineRequest> lines) {
		if (lines.size() > OrderLimits.MAX_LINES) {
			throw new CatalogException("lines must be at most " + OrderLimits.MAX_LINES);
		}
		int sum = 0;
		for (var line : lines) {
			if (line.qty() < 1) {
				throw new CatalogException("qty must be at least 1");
			}
			if (line.qty() > OrderLimits.MAX_LINE_QTY) {
				throw new CatalogException("qty must be at most " + OrderLimits.MAX_LINE_QTY);
			}
			sum = Math.addExact(sum, lineCents(unitPriceCents(line.sku(), line.size()), line.qty()));
		}
		return sum;
	}

	int lineCents(int unitPriceCents, int qty) {
		return Math.multiplyExact(unitPriceCents, qty);
	}
}
