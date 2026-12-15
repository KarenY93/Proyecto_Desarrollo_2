import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../core/i18n/t.pipe';
import { VersionService, shortCommit } from '../core/version.service';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
})
export class FooterComponent implements OnInit {
  readonly versions = inject(VersionService);
  readonly short = shortCommit;
  readonly year = new Date().getFullYear();

  ngOnInit(): void {
    this.versions.load();
  }
}
