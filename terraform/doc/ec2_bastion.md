# Terraform Module: EC2 Bastion

This Terraform module allows you to create EC2 bastion host which can be accessed by AWS session manager and with s3 bucket which can be used to store/upload/download objects to be used for debug activities.

## Usage
```terraform
module "ec2_bastion" {
  source = "../../modules/ec2_bastion"

  region                 = "eu-central-1"
  environment            = "development"
  name                   = "project_name"
  subnet_id              = ["subnet-11111"]
  vpc_security_group_ids = ["sg-11111111"]
  ami_id                 = "ami-08a0d1e16fc3f61ea"
  instance_type          = "t2.micro"
  volume_size            = 30

  authorized_keys = [
    "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC2a2IGeKpouphOLXuyhcxHgZ3q/5ONkaPlXtswAGXP+yqbn9NF3EzwG6pMO4vi34d4OvQATUwTlfa7aRB5s7zfYK7PfONu5PZd0HtaNuSrSLlB0+hvq8B4t96H0NMgOuW4+eKtUkaDy3jYPGFw1tTFmlRYrqFNobD7DroNcnVq5Y0X3jByeuxLDqCjG+H9gy6UxvRqQgplnsmeKI1vEAWe7QFiu5sN4AKXGLXRMSloJuW858U9+Y9SM+fnE2pv2kYNdd0CV5eLhydPm7zu2VbhNrZli3zIkfsT3vSfkvxC+I0acTbge49sk+HHzuOyhaBrVZ2G4E2CELzix2ofUGqD mohamedinjed.mansouri@infor.com",
    ]


  additional_tags = {
    "Environment" = "dev"
    "Project"     = "project_name"
  }
}

```