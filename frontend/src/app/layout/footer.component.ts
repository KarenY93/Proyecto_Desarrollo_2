import { Component, OnInit, inject } from '@angular/core';
import { VersionService, shortCommit } from '../core/version.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
})
export class FooterComponent implements OnInit {
  readonly versions = inject(VersionService);
  readonly short = shortCommit;

  ngOnInit(): void {
    this.versions.load();
  }
}
