import { Item } from '../item.model';

/**
 * Whether the item was never published. The server says which version is a draft only to its submitter and to the
 * administrator of the site.
 */
export function isDraftItem(item: Item): boolean {
  return item?.isArchived === false && !item.isWithdrawn && !item.hasMetadata('dc.date.accessioned');
}
