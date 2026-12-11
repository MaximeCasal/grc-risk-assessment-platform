from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("assessments", "0008_close_campaigns_with_conclusions")]
    operations = [
        migrations.CreateModel(
            name="ApplicationInterface",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("flow_type", models.CharField(max_length=100)),
                ("data_exchanged", models.TextField()),
                ("business_process", models.CharField(max_length=150)),
                ("criticality", models.CharField(choices=[("LOW", "Faible"), ("MEDIUM", "Modérée"), ("HIGH", "Importante"), ("CRITICAL", "Critique")], default="MEDIUM", max_length=12)),
                ("frequency", models.CharField(blank=True, max_length=80)),
                ("dependency", models.TextField(blank=True)),
                ("comment", models.TextField(blank=True)),
                ("source", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="outgoing_interfaces", to="assessments.application")),
                ("target", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="incoming_interfaces", to="assessments.application")),
            ], options={"ordering": ["source__code", "target__code", "flow_type"]},
        ),
        migrations.AddConstraint(model_name="applicationinterface", constraint=models.UniqueConstraint(fields=("source", "target", "flow_type"), name="unique_application_interface")),
    ]
