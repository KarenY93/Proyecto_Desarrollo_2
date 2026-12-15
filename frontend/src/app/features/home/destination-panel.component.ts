import { Component, OnInit, inject, signal } from '@angular/core';
import { CoastalWeather, WeatherApiService } from './weather-api.service';

@Component({
  selector: 'app-destination-panel',
  templateUrl: './destination-panel.component.html',
  styleUrl: './destination-panel.component.css',
})
export class DestinationPanelComponent implements OnInit {
  private readonly weatherApi = inject(WeatherApiService);

  protected readonly weather = signal<CoastalWeather | null>(null);
  protected readonly weatherError = signal(false);

  ngOnInit(): void {
    this.weatherApi.getCoastalWeather().subscribe({
      next: (data) => this.weather.set(data),
      error: () => this.weatherError.set(true),
    });
  }
}
