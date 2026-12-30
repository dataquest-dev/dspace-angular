import { ChartDrawerService } from './chart-drawer.service';

describe('ChartDrawerService', () => {
  const height = 400;
  let container: HTMLElement;

  const pointHeights = () => Array.from(container.querySelectorAll('circle'))
    .map((point) => Number(point.getAttribute('cy')));

  beforeEach(() => {
    container = document.createElement('div');
  });

  it('should draw the points on the bottom axis when all values are zero', () => {
    const data = [{ period: '2025', views: 19, downloads: 0 }, { period: '2026', views: 5, downloads: 0 }];

    new ChartDrawerService().drawChart(container, data, 'downloads', () => null, false, { height });

    expect(pointHeights()).toEqual([height, height]);
  });

  it('should draw only the zero on the bottom axis when there is another value', () => {
    const data = [{ period: '2025', views: 0, downloads: 0 }, { period: '2026', views: 5, downloads: 0 }];

    new ChartDrawerService().drawChart(container, data, 'views', () => null, false, { height });

    expect(pointHeights()[0]).toBe(height);
    expect(pointHeights()[1]).toBeLessThan(height);
  });
});
